/**
 * @concept Payment via the provider, card data never in the app. A PaymentPort
 *   `initiate` opens a Stripe session and returns only a client secret; the
 *   allowlisted <PaymentStep> island mounts Stripe's Payment Element with it, so
 *   card fields live solely inside Stripe's iframe. On confirmation the server
 *   `complete`s the cart into an Order and clears the cart cookie — guest-only,
 *   no order history. Every path is a CommerceError value, never a throw.
 * @why This is the SAQ-A posture: we can't leak card data we never touch. Keeping
 *   payment behind a port means the whole flow (session → completion → order)
 *   is proven against the fixture with no Stripe and no network, and the static
 *   audits guarantee no card input can sneak into our markup and no auth surface
 *   can appear alongside it.
 * @done Fixture initiate/complete drive the lifecycle and refuse an empty cart;
 *   payment actions need a cart cookie and clear it once the order is placed;
 *   the Medusa adapter maps the order and turns a completion error into UserError;
 *   src/ has zero card-field markup and zero auth vocabulary; PaymentElement is
 *   the only payment surface and the JS-off statement is present.
 */
import { describe, expect, it } from "vitest";
import type { HttpTypes } from "@medusajs/types";
import { Money } from "@kernel/model";
import { fixtureCatalog, makeFixtureCommerce, makeFixturePayment } from "@adapters/fixture";
import { makeMemorySession } from "@adapters/session";
import { mapOrder, makeMedusaPayment, type PaymentSource } from "@adapters/medusa";
import { makePaymentActions } from "@app/functions/payment";
import { srcFiles, stripComments, stripCommentsAndStrings } from "./_support";

const variantId = fixtureCatalog[0]!.variants.find((v) => v.available)!.id;

/** A fixture commerce + payment pair, with a freshly filled cart id. */
const setup = async () => {
  const commerce = makeFixtureCommerce(fixtureCatalog);
  const payment = makeFixturePayment(commerce);
  const created = await commerce.createCart("USD");
  if (created.kind !== "ok") throw new Error("createCart failed");
  const id = created.value.id;
  const added = await commerce.addLine(id, { variantId, quantity: 2 });
  if (added.kind !== "ok") throw new Error("addLine failed");
  return { commerce, payment, id, cart: added.value };
};

describe("fixture payment lifecycle", () => {
  it("initiate returns a Stripe client secret for a non-empty cart", async () => {
    const { payment, id } = await setup();
    const r = await payment.initiate(id);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") {
      expect(r.value.provider).toBe("stripe");
      expect(r.value.clientSecret.length).toBeGreaterThan(0);
    }
  });

  it("refuses to open a session for an empty cart", async () => {
    const commerce = makeFixtureCommerce(fixtureCatalog);
    const payment = makeFixturePayment(commerce);
    const created = await commerce.createCart("USD");
    if (created.kind !== "ok") throw new Error("createCart failed");
    const r = await payment.initiate(created.value.id);
    expect(r.kind).toBe("err");
    if (r.kind === "err") expect(r.error.kind).toBe("user-error");
  });

  it("complete turns the cart into an order at the cart's own total", async () => {
    const { payment, id, cart } = await setup();
    const r = await payment.complete(id);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") {
      expect(r.value.id).toContain("order_");
      expect(Money.format(r.value.total)).toBe(Money.format(cart.total));
    }
  });
});

describe("payment server actions over a session cookie", () => {
  it("cannot pay without a cart cookie", async () => {
    const { commerce } = await setup();
    const actions = makePaymentActions({
      payment: makeFixturePayment(commerce),
      session: makeMemorySession(),
    });
    const r = await actions.begin();
    expect(r.kind).toBe("err");
    if (r.kind === "err") expect(r.error.kind).toBe("not-found");
  });

  it("places the order and clears the cart cookie on success", async () => {
    const { payment, id } = await setup();
    const session = makeMemorySession(id);
    const actions = makePaymentActions({ payment, session });

    const begun = await actions.begin();
    expect(begun.kind).toBe("ok");

    const done = await actions.complete();
    expect(done.kind).toBe("ok");
    expect(session.getCartId()).toBeUndefined(); // guest cart forgotten after the order
  });
});

// ---- Medusa payment adapter ------------------------------------------------

const storeOrder = {
  id: "order_medusa_1",
  currency_code: "usd",
  total: 76,
} as unknown as HttpTypes.StoreOrder;

describe("Medusa payment adapter maps orders and translates failures", () => {
  it("mapOrder reads the backend total", () => {
    const r = mapOrder(storeOrder);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") {
      expect(r.value.id).toBe("order_medusa_1");
      expect(Money.format(r.value.total)).toBe("$76.00");
    }
  });

  it("a missing client secret is Unavailable, not a silent empty string", async () => {
    const source: PaymentSource = {
      initiate: () => Promise.resolve({ clientSecret: "", provider: "stripe" }),
      complete: () => Promise.resolve({ order: storeOrder }),
    };
    const r = await makeMedusaPayment({ source }).initiate("cart_1" as never);
    expect(r.kind).toBe("err");
    if (r.kind === "err") expect(r.error.kind).toBe("unavailable");
  });

  it("a completion refused by the backend is a UserError value", async () => {
    const source: PaymentSource = {
      initiate: () => Promise.resolve({ clientSecret: "pi_x_secret", provider: "stripe" }),
      complete: () => Promise.resolve({ error: "payment was not authorized" }),
    };
    const r = await makeMedusaPayment({ source }).complete("cart_1" as never);
    expect(r.kind).toBe("err");
    if (r.kind === "err") {
      expect(r.error.kind).toBe("user-error");
      if (r.error.kind === "user-error") expect(r.error.message).toContain("authorized");
    }
  });

  it("a throwing source is translated, never re-thrown", async () => {
    const source: PaymentSource = {
      initiate: () => Promise.reject(Object.assign(new Error("down"), { status: 503 })),
      complete: () => Promise.reject(new Error("down")),
    };
    const r = await makeMedusaPayment({ source }).initiate("cart_1" as never);
    expect(r.kind).toBe("err");
    if (r.kind === "err") expect(r.error.kind).toBe("unavailable");
  });
});

// ---- Static audits ---------------------------------------------------------

describe("card data never touches the app", () => {
  const CARD_MARKUP: ReadonlyArray<RegExp> = [
    /\bcard[-_]?number\b/i,
    /\bcardnumber\b/i,
    /\bcvc\b/i,
    /\bcvv\b/i,
    /\bexpir(?:y|ation)\b/i,
    /autocomplete\s*=\s*["']cc-/i,
    /name\s*=\s*["'][^"']*card[^"']*["']/i,
  ];

  it("no source file contains card-field markup", () => {
    for (const f of srcFiles()) {
      const code = stripComments(f.text); // keep strings (attribute values), drop comments
      for (const re of CARD_MARKUP) {
        expect(re.test(code), `${f.path} contains card-field markup: ${re}`).toBe(false);
      }
    }
  });

  it("the payment island's only payment surface is the Payment Element", () => {
    const step = srcFiles().find((f) => f.path.endsWith("payment/PaymentStep.tsx"));
    expect(step, "PaymentStep.tsx present").toBeDefined();
    if (!step) return;
    expect(step.text).toContain("<PaymentElement");
    expect(/<input\b/i.test(step.text), "PaymentStep renders no <input>").toBe(false);
    expect(/client-justified:/i.test(step.text)).toBe(true);
    expect(step.text).toContain("<noscript>"); // JS-off explanatory statement
  });
});

describe("no auth surface appears alongside payment", () => {
  it("src/ still has zero auth vocabulary and no customer/auth endpoints", () => {
    const banned = /\b(?:login|logout|signin|signout|authenticate|password|passwd)\b/i;
    const routes = /\/(?:store\/customers|auth\/customer|admin\/)/;
    for (const f of srcFiles()) {
      const code = stripCommentsAndStrings(f.text);
      expect(banned.test(code), `${f.path} references auth`).toBe(false);
      expect(routes.test(f.text), `${f.path} hits a customer/auth route`).toBe(false);
    }
  });
});
