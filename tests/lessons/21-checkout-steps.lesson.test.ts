/**
 * @concept Checkout as an explicit typed state machine. CheckoutState is a linear
 *   chain — Browsing → Addressed → ShippingChosen → PaymentPending → Completed —
 *   and `transition(state, event)` is a total function: the one event valid for a
 *   state advances it, every other pairing is an OutOfOrder value and the state is
 *   unchanged. `begin` refuses an empty cart. Each later state carries what the
 *   earlier ones proved, so "shipping without an address" is unconstructable.
 * @why A checkout is where money and mistakes meet. Modelling the steps as data
 *   with unrepresentable illegal transitions means the compiler — not a runtime
 *   guard bolted on later — rejects out-of-order flows, and every branch is a
 *   value a native form post can render without exceptions crossing a layer.
 * @done begin blocks the empty cart and opens Browsing otherwise; the happy path
 *   walks all five states carrying contact + shipping forward; out-of-order events
 *   are typed errors that don't mutate state; Contact.make validates email/address/
 *   country; transitions never throw and never mutate their input.
 */
import { describe, expect, it } from "vitest";
import { Money } from "@kernel/model";
import type { Cart } from "@kernel/model";
import {
  begin,
  transition,
  Contact,
  CheckoutError,
  type CheckoutEvent,
  type CheckoutState,
  type Address,
  type ShippingOption,
} from "@kernel/checkout";
import { fixtureCatalog, makeFixtureCommerce } from "@adapters/fixture";

const commerce = makeFixtureCommerce(fixtureCatalog);
const variantId = fixtureCatalog[0]!.variants[0]!.id;

/** A real, repriced Cart with one line (via the fixture backend). */
const filledCart = async (): Promise<Cart> => {
  const created = await commerce.createCart("USD");
  if (created.kind !== "ok") throw new Error("createCart failed");
  const added = await commerce.addLine(created.value.id, { variantId, quantity: 1 });
  if (added.kind !== "ok") throw new Error("addLine failed");
  return added.value;
};

const emptyCart = async (): Promise<Cart> => {
  const created = await commerce.createCart("USD");
  if (created.kind !== "ok") throw new Error("createCart failed");
  return created.value;
};

/** Unwrap a Money for fixtures; an invalid literal fails the test loudly. */
const usd = (minor: number): Money => {
  const m = Money.make(minor, "USD");
  if (m.kind !== "ok") throw new Error(`bad money: ${minor}`);
  return m.value;
};

const address: Address = {
  name: "Sam Guest",
  line1: "1 Therapy Way",
  city: "Portland",
  postalCode: "97201",
  countryCode: "us",
};
const shipping: ShippingOption = { id: "so_standard", name: "Standard", amount: usd(500) };

const contact = (() => {
  const c = Contact.make("sam@example.com", address);
  if (c.kind !== "ok") throw new Error("fixture contact invalid");
  return c.value;
})();

/** Unwrap an ok transition or fail the test with the error. */
const advance = (state: CheckoutState, event: CheckoutEvent): CheckoutState => {
  const r = transition(state, event);
  if (r.kind !== "ok") throw new Error(`unexpected reject: ${CheckoutError.message(r.error)}`);
  return r.value;
};

describe("entering checkout", () => {
  it("an empty cart cannot check out", async () => {
    const r = begin(await emptyCart());
    expect(r.kind).toBe("err");
    if (r.kind === "err") expect(r.error.kind).toBe("empty-cart");
  });

  it("a cart with lines opens in Browsing", async () => {
    const r = begin(await filledCart());
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.value.kind).toBe("browsing");
  });
});

describe("the happy path walks every state, carrying data forward", () => {
  it("browsing → addressed → shipping-chosen → payment-pending → completed", async () => {
    const opened = begin(await filledCart());
    if (opened.kind !== "ok") throw new Error("begin failed");

    const addressed = advance(opened.value, { kind: "provide-contact", contact });
    expect(addressed.kind).toBe("addressed");

    const chosen = advance(addressed, { kind: "choose-shipping", option: shipping });
    expect(chosen.kind).toBe("shipping-chosen");
    if (chosen.kind === "shipping-chosen") {
      expect(chosen.contact.email).toBe("sam@example.com"); // contact carried forward
      expect(chosen.shipping.id).toBe("so_standard");
    }

    const pending = advance(chosen, { kind: "request-payment" });
    expect(pending.kind).toBe("payment-pending");

    const done = advance(pending, { kind: "complete", orderId: "order_1" });
    expect(done.kind).toBe("completed");
    if (done.kind === "completed") expect(done.orderId).toBe("order_1");
  });
});

describe("out-of-order events are typed errors, not mutations", () => {
  it("cannot choose shipping before an address exists", async () => {
    const opened = begin(await filledCart());
    if (opened.kind !== "ok") throw new Error("begin failed");
    const r = transition(opened.value, { kind: "choose-shipping", option: shipping });
    expect(r.kind).toBe("err");
    if (r.kind === "err") {
      expect(r.error.kind).toBe("out-of-order");
      if (r.error.kind === "out-of-order") {
        expect(r.error.from).toBe("browsing");
        expect(r.error.event).toBe("choose-shipping");
      }
    }
    // the original state is untouched
    expect(opened.value.kind).toBe("browsing");
  });

  it("cannot request payment straight from an address", async () => {
    const opened = begin(await filledCart());
    if (opened.kind !== "ok") throw new Error("begin failed");
    const addressed = advance(opened.value, { kind: "provide-contact", contact });
    expect(transition(addressed, { kind: "request-payment" }).kind).toBe("err");
  });

  it("a completed order is terminal", async () => {
    const done: CheckoutState = { kind: "completed", orderId: "order_1" };
    expect(transition(done, { kind: "provide-contact", contact }).kind).toBe("err");
  });
});

describe("Contact.make validates the buyer's details", () => {
  it("rejects a malformed email", () => {
    expect(Contact.make("not-an-email", address).kind).toBe("err");
  });
  it("rejects an incomplete address", () => {
    expect(Contact.make("sam@example.com", { ...address, city: "  " }).kind).toBe("err");
  });
  it("rejects a non-ISO country code", () => {
    expect(Contact.make("sam@example.com", { ...address, countryCode: "USA" }).kind).toBe("err");
  });
  it("accepts a well-formed contact and trims the email", () => {
    const r = Contact.make("  sam@example.com  ", address);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.value.email).toBe("sam@example.com");
  });
});

describe("transition is pure", () => {
  it("never throws and never mutates its input state", async () => {
    const opened = begin(await filledCart());
    if (opened.kind !== "ok") throw new Error("begin failed");
    const before = JSON.stringify(opened.value);
    transition(opened.value, { kind: "choose-shipping", option: shipping }); // an illegal event
    transition(opened.value, { kind: "provide-contact", contact }); // a legal one
    expect(JSON.stringify(opened.value)).toBe(before);
  });
});
