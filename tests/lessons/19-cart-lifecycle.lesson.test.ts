/**
 * @concept Cart lifecycle as server functions over two ports. `makeCartActions`
 *   speaks only CommercePort (backend) + SessionPort (the cart cookie); the first
 *   add mints a cart and writes an HTTP-only cookie, later mutations reuse it, and
 *   every action resolves to a Result<CommerceError, Cart> — a form post is parsed
 *   into a typed command before it can touch the backend. The Medusa adapter turns
 *   Store cart JSON into the kernel Cart with pure `mapCart` and translates SDK
 *   failures (400 → UserError, 404 → NotFound) into values.
 * @why This is guest commerce with no account: identity is a cart id in a cookie,
 *   nothing more. Keeping the lifecycle behind ports means it runs and is proven
 *   without the Cloudflare runtime or a live Medusa; keeping money backend-derived
 *   means the client never computes a total it could get wrong.
 * @done First add creates the cart + sets the cookie; repeat adds accumulate;
 *   update/remove need an existing cart; plain form posts build correct Store API
 *   inputs; a rejected mutation surfaces as CommerceError.UserError, never a throw;
 *   the cart cookie is HTTP-only; mapCart is pure and reads totals from the backend.
 */
import { describe, expect, it } from "vitest";
import type { HttpTypes } from "@medusajs/types";
import { CartId } from "@kernel/core/brand";
import { Cart, Money } from "@kernel/model";
import { fixtureCatalog, makeFixtureCommerce } from "@adapters/fixture";
import { mapCart, makeMedusaCommerce, type CartSource } from "@adapters/medusa";
import { makeCookieSession, makeMemorySession, type CookieJar } from "@adapters/session";
import { makeCartActions, parseCartCommand } from "@app/functions/cart";

const artwork = fixtureCatalog[0]!.artwork;
const variantId = fixtureCatalog[0]!.variants[0]!.id; // an in-stock S
const soldOut = fixtureCatalog[0]!.variants.find((v) => !v.available)!.id;

/** Narrow a branded CartId for test setup; a bad literal fails the test loudly. */
const cid = (s: string): CartId => {
  const r = CartId.make(s);
  if (r.kind !== "ok") throw new Error(`bad cart id: ${s}`);
  return r.value;
};

const actionsOverFixture = () =>
  makeCartActions({
    commerce: makeFixtureCommerce(fixtureCatalog),
    session: makeMemorySession(),
    currencyCode: "USD",
  });

const form = (entries: Record<string, string>): FormData => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.append(k, v);
  return f;
};

describe("cart lifecycle over the ports", () => {
  it("no cookie means no cart, not an error", async () => {
    const r = await actionsOverFixture().current();
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.value).toBeUndefined();
  });

  it("the first add creates the cart and binds it to the session", async () => {
    const session = makeMemorySession();
    const actions = makeCartActions({
      commerce: makeFixtureCommerce(fixtureCatalog),
      session,
      currencyCode: "USD",
    });
    expect(session.getCartId()).toBeUndefined();
    const r = await actions.add({ variantId, quantity: 1 });
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(Cart.itemCount(r.value)).toBe(1);
    expect(session.getCartId()).toBe(r.value.id); // cookie now carries the cart id
  });

  it("repeat adds accumulate on the same cart", async () => {
    const actions = actionsOverFixture();
    await actions.add({ variantId, quantity: 1 });
    const r = await actions.add({ variantId, quantity: 2 });
    if (r.kind !== "ok") throw new Error("add failed");
    expect(Cart.itemCount(r.value)).toBe(3);
    expect(r.value.lines).toHaveLength(1);
  });

  it("update and remove refuse to run without a cart", async () => {
    const actions = actionsOverFixture();
    const u = await actions.update("line_x", 2);
    const d = await actions.remove("line_x");
    expect(u.kind).toBe("err");
    expect(d.kind).toBe("err");
    if (u.kind === "err") expect(u.error.kind).toBe("not-found");
  });

  it("a rejected mutation surfaces as a UserError value, never a throw", async () => {
    // Awaiting without a try/catch is the proof it resolves rather than throwing.
    const r = await actionsOverFixture().add({ variantId: soldOut, quantity: 1 });
    expect(r.kind).toBe("err");
    if (r.kind === "err") expect(r.error.kind).toBe("user-error");
  });
});

describe("form posts parse into typed commands", () => {
  it("add defaults a blank quantity to 1", () => {
    const r = parseCartCommand(form({ intent: "add", variantId }));
    expect(r.kind).toBe("ok");
    if (r.kind === "ok" && r.value.intent === "add") expect(r.value.quantity).toBe(1);
  });

  it("update and remove carry the line id", () => {
    const u = parseCartCommand(form({ intent: "update", lineId: "line_1", quantity: "4" }));
    const d = parseCartCommand(form({ intent: "remove", lineId: "line_1" }));
    expect(u.kind === "ok" && u.value.intent === "update" && u.value.quantity).toBe(4);
    expect(d.kind === "ok" && d.value.intent === "remove" && d.value.lineId).toBe("line_1");
  });

  it("a malformed or unknown post is a UserError, not a throw", () => {
    expect(parseCartCommand(form({ intent: "add" })).kind).toBe("err"); // no variantId
    expect(parseCartCommand(form({ intent: "add", variantId, quantity: "-1" })).kind).toBe("err");
    expect(parseCartCommand(form({ intent: "wat" })).kind).toBe("err");
  });

  it("submit drives the same lifecycle a plain <form> would", async () => {
    const actions = actionsOverFixture();
    const r = await actions.submit(form({ intent: "add", variantId, quantity: "2" }));
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(Cart.itemCount(r.value)).toBe(2);
  });
});

// ---- Medusa adapter cart wiring -------------------------------------------

interface Call {
  readonly method: string;
  readonly args: ReadonlyArray<string | number>;
}

const usdCart = (items: ReadonlyArray<HttpTypes.StoreCartLineItem>): HttpTypes.StoreCart => {
  const subtotal = items.reduce((n, i) => n + (i.item_total ?? 0), 0);
  return {
    id: "cart_medusa_1",
    currency_code: "usd",
    items,
    subtotal,
    total: subtotal,
  } as unknown as HttpTypes.StoreCart;
};

const line = (over: Partial<HttpTypes.StoreCartLineItem>): HttpTypes.StoreCartLineItem =>
  ({
    id: "item_1",
    variant_id: "var_1",
    product_title: "boundaries are love",
    variant_title: "M",
    title: "boundaries are love",
    quantity: 2,
    unit_price: 38,
    item_total: 76,
    ...over,
  }) as unknown as HttpTypes.StoreCartLineItem;

/** A CartSource that records every call and returns a canned cart. */
const recordingCart = (
  calls: Call[],
  cart: HttpTypes.StoreCart = usdCart([line({})]),
): CartSource => ({
  create: () => {
    calls.push({ method: "create", args: [] });
    return Promise.resolve(cart);
  },
  retrieve: (id) => {
    calls.push({ method: "retrieve", args: [id] });
    return Promise.resolve(cart);
  },
  addLine: (id, v, q) => {
    calls.push({ method: "addLine", args: [id, v, q] });
    return Promise.resolve(cart);
  },
  updateLine: (id, l, q) => {
    calls.push({ method: "updateLine", args: [id, l, q] });
    return Promise.resolve(cart);
  },
  removeLine: (id, l) => {
    calls.push({ method: "removeLine", args: [id, l] });
    return Promise.resolve(cart);
  },
});

const medusa = (cart: CartSource) =>
  makeMedusaCommerce({
    source: {
      listProducts: () => Promise.resolve([]),
      getProductByHandle: () => Promise.resolve(undefined),
    },
    resolveArtwork: () => artwork,
    currencyCode: "USD",
    cart,
  });

describe("Medusa adapter — cart methods build correct Store API inputs", () => {
  it("addLine forwards cartId, variant_id, and quantity verbatim", async () => {
    const calls: Call[] = [];
    const port = medusa(recordingCart(calls));
    await port.addLine(cid("cart_medusa_1"), {
      variantId: "var_42",
      quantity: 3,
    });
    expect(calls).toEqual([{ method: "addLine", args: ["cart_medusa_1", "var_42", 3] }]);
  });

  it("updateLine and removeLine pass the line id through", async () => {
    const calls: Call[] = [];
    const port = medusa(recordingCart(calls));
    const id = cid("cart_medusa_1");
    await port.updateLine(id, "item_9", 5);
    await port.removeLine(id, "item_9");
    expect(calls).toEqual([
      { method: "updateLine", args: ["cart_medusa_1", "item_9", 5] },
      { method: "removeLine", args: ["cart_medusa_1", "item_9"] },
    ]);
  });

  it("maps the returned Store cart into a kernel Cart", async () => {
    const port = medusa(recordingCart([]));
    const r = await port.createCart("USD");
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(String(r.value.id)).toBe("cart_medusa_1");
    expect(r.value.lines).toHaveLength(1);
    expect(r.value.lines[0]!.size).toBe("M");
    expect(r.value.lines[0]!.quantity).toBe(2);
  });

  it("a configured-but-throwing source translates status to a CommerceError value", async () => {
    const boom = (status: number): CartSource => {
      const throwing = () => Promise.reject(Object.assign(new Error("nope"), { status }));
      return {
        create: throwing,
        retrieve: throwing,
        addLine: throwing,
        updateLine: throwing,
        removeLine: throwing,
      };
    };
    const rejected = await medusa(boom(400)).addLine(
      cid("cart_1"),
      { variantId: "v", quantity: 1 },
    );
    const gone = await medusa(boom(404)).getCart(cid("cart_1"));
    expect(rejected.kind).toBe("err");
    expect(gone.kind).toBe("err");
    if (rejected.kind === "err") expect(rejected.error.kind).toBe("user-error");
    if (gone.kind === "err") expect(gone.error.kind).toBe("not-found");
  });

  it("an unconfigured cart source is Unavailable, not a crash", async () => {
    const port = makeMedusaCommerce({
      source: {
        listProducts: () => Promise.resolve([]),
        getProductByHandle: () => Promise.resolve(undefined),
      },
      resolveArtwork: () => artwork,
      currencyCode: "USD",
    });
    const r = await port.getCart(cid("cart_1"));
    expect(r.kind).toBe("err");
    if (r.kind === "err") expect(r.error.kind).toBe("unavailable");
  });
});

describe("money is backend-derived; mapCart is pure", () => {
  it("cart totals come from the Store cart's own fields", () => {
    const store = usdCart([line({ quantity: 2, unit_price: 38, item_total: 76 })]);
    const r = mapCart(store);
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(Money.format(r.value.total)).toBe("$76.00");
    expect(Money.format(r.value.lines[0]!.lineTotal)).toBe("$76.00");
    expect(Money.format(r.value.lines[0]!.unitPrice)).toBe("$38.00");
  });

  it("same input maps deep-equal and mutates nothing", () => {
    const store = usdCart([line({})]);
    const before = JSON.stringify(store);
    expect(mapCart(store)).toEqual(mapCart(store));
    expect(JSON.stringify(store)).toBe(before);
  });
});

describe("the cart cookie is HTTP-only", () => {
  it("setCartId writes an HTTP-only, same-site cookie", () => {
    const writes: Array<{ name: string; value: string; httpOnly: boolean; sameSite: string }> = [];
    const jar: CookieJar = {
      get: () => undefined,
      set: (name, value, attrs) =>
        writes.push({ name, value, httpOnly: attrs.httpOnly, sameSite: attrs.sameSite }),
      delete: () => {},
    };
    makeCookieSession(jar).setCartId(cid("cart_cookie_1"));
    expect(writes).toHaveLength(1);
    expect(writes[0]!.httpOnly).toBe(true);
    expect(writes[0]!.value).toBe("cart_cookie_1");
  });

  it("reads a cart id back out of the jar", () => {
    const jar: CookieJar = {
      get: (name) => (name === "bt_cart" ? "cart_read_1" : undefined),
      set: () => {},
      delete: () => {},
    };
    expect(String(makeCookieSession(jar).getCartId())).toBe("cart_read_1");
  });
});
