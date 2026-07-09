/**
 * @concept The commerce port + fixture adapter — rings L1/L3 of the onion. The
 *   kernel owns readonly Product/Variant/Cart/Money ADTs and a CommerceError
 *   union; `CommercePort` is the interface pages depend on; the fixture adapter
 *   satisfies it with in-memory data and zero I/O. Every method returns
 *   `Result<CommerceError, _>`.
 * @why Pages must never touch the SDK or throw. A port typed purely in kernel
 *   ADTs, with a pure fixture implementation, lets the whole storefront be built
 *   and tested before Medusa exists — and guarantees failures are values the
 *   caller must match on, never exceptions crossing a layer.
 * @done Money.format is currency-correct (own exponent); the fixture adapter is
 *   structurally a CommercePort; known handle → ok, unknown handle → NotFound
 *   (never a throw); the cart lifecycle reprices from backend-derived totals,
 *   and an unavailable variant surfaces as a UserError value.
 */
import { describe, expect, it } from "vitest";
import { CartId, Handle } from "@kernel/core/brand";
import { Money } from "@kernel/model";
import type { CommercePort } from "@ports/commerce";
import { fixtureCatalog, makeFixtureCommerce } from "@adapters/fixture";

const port: CommercePort = makeFixtureCommerce(fixtureCatalog);

/** All inputs here are known-valid kebab handles, so this always resolves ok. */
const handleOf = (raw: string): Handle => {
  const h = Handle.make(raw);
  return h.kind === "ok" ? h.value : (raw as Handle);
};

describe("Money — backend-derived, currency-correct", () => {
  it("make rejects non-integer minor units and non-ISO currency as values", () => {
    expect(Money.make(3800, "USD").kind).toBe("ok");
    expect(Money.make(38.5, "USD").kind).toBe("err");
    expect(Money.make(3800, "dollars").kind).toBe("err");
  });

  it("format renders minor units using the currency's own exponent", () => {
    const usd = Money.make(3800, "USD");
    const jpy = Money.make(3800, "JPY");
    if (usd.kind === "ok") expect(Money.format(usd.value, "en-US")).toBe("$38.00");
    if (jpy.kind === "ok") expect(Money.format(jpy.value, "en-US")).toBe("¥3,800");
  });

  it("sum rejects mixed currencies as a typed error (no silent coercion)", () => {
    const a = Money.make(100, "USD");
    const b = Money.make(200, "EUR");
    if (a.kind === "ok" && b.kind === "ok")
      expect(Money.sum([a.value, b.value], "USD").kind).toBe("err");
  });
});

describe("fixture adapter satisfies CommercePort", () => {
  it("listProducts resolves ok with the full catalog", async () => {
    const r = await port.listProducts();
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.value.length).toBe(fixtureCatalog.length);
  });

  it("getProduct resolves a known handle to ok", async () => {
    const known = fixtureCatalog[0]!.handle;
    const r = await port.getProduct(known);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.value.handle).toBe(known);
  });

  it("getProduct on an unknown handle is NotFound, never a throw", async () => {
    const r = await port.getProduct(handleOf("no-such-tee"));
    expect(r.kind).toBe("err");
    if (r.kind === "err") expect(r.error.kind).toBe("not-found");
  });
});

describe("cart lifecycle — totals backend-derived, failures are values", () => {
  const available = fixtureCatalog[0]!.variants.find((v) => v.available)!;

  it("create → add reprices subtotal/total from line totals (no client math)", async () => {
    const created = await port.createCart("USD");
    expect(created.kind).toBe("ok");
    if (created.kind !== "ok") return;

    const added = await port.addLine(created.value.id, {
      variantId: available.id,
      quantity: 2,
    });
    expect(added.kind).toBe("ok");
    if (added.kind !== "ok") return;

    expect(added.value.lines.length).toBe(1);
    expect(added.value.lines[0]!.quantity).toBe(2);
    expect(added.value.subtotal.amount).toBe(available.price.amount * 2);
    expect(added.value.total.amount).toBe(added.value.subtotal.amount);
  });

  it("unknown cart id → NotFound; unavailable variant → UserError", async () => {
    const ghost = CartId.make("cart_ghost");
    if (ghost.kind === "ok") {
      const r = await port.getCart(ghost.value);
      expect(r.kind).toBe("err");
      if (r.kind === "err") expect(r.error.kind).toBe("not-found");
    }

    const unavailable = fixtureCatalog[0]!.variants.find((v) => !v.available);
    const cart = await port.createCart("USD");
    if (unavailable && cart.kind === "ok") {
      const r = await port.addLine(cart.value.id, {
        variantId: unavailable.id,
        quantity: 1,
      });
      expect(r.kind).toBe("err");
      if (r.kind === "err") expect(r.error.kind).toBe("user-error");
    }
  });

  it("update to a new quantity, then remove, drops the line and reprices to zero", async () => {
    const cart = await port.createCart("USD");
    if (cart.kind !== "ok") return;
    const added = await port.addLine(cart.value.id, { variantId: available.id, quantity: 1 });
    if (added.kind !== "ok") return;
    const lineId = added.value.lines[0]!.id;

    const updated = await port.updateLine(cart.value.id, lineId, 3);
    expect(updated.kind === "ok" && updated.value.lines[0]!.quantity === 3).toBe(true);

    const removed = await port.removeLine(cart.value.id, lineId);
    expect(removed.kind === "ok" && removed.value.lines.length === 0).toBe(true);
    if (removed.kind === "ok") expect(removed.value.subtotal.amount).toBe(0);
  });

  it("every port method resolves to a Result shape (kind ok|err)", async () => {
    const created = await port.createCart("USD");
    const results = [
      await port.listProducts(),
      await port.getProduct(handleOf("anything-here")),
      created,
    ];
    for (const r of results) expect(r.kind === "ok" || r.kind === "err").toBe(true);
  });
});
