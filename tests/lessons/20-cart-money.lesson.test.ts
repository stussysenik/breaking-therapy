/**
 * @concept Optimistic cart, backend-derived money. The reducer echoes quantity
 *   changes and removals instantly and flags the cart "settling", then either
 *   reconciles to the server's cart or rolls back on a UserError — but it never
 *   computes an amount. Every price and total is a Money value carried verbatim
 *   from a server-confirmed Cart and printed by Money.format; the client does no
 *   arithmetic on `.amount`.
 * @why A total the client adds up is a total the client can get wrong (rounding,
 *   tax, promotions, currency). Letting the backend own every amount and keeping
 *   optimism to counts + presence means the drawer feels instant without ever
 *   showing a number Medusa didn't quote.
 * @done init/optimisticQuantity/optimisticRemove/reconcile/rollback behave as a
 *   pure state machine that leaves inputs untouched and never changes the money
 *   fields optimistically; the cart island and reducer contain no `.amount` and
 *   render money only through Money.format.
 */
import { describe, expect, it } from "vitest";
import { Money } from "@kernel/model";
import type { Cart } from "@kernel/model";
import { fixtureCatalog, makeFixtureCommerce } from "@adapters/fixture";
import {
  init,
  optimisticQuantity,
  optimisticRemove,
  reconcile,
  rollback,
} from "@app/functions/optimistic";
import { srcFiles, stripCommentsAndStrings } from "./_support";

const commerce = makeFixtureCommerce(fixtureCatalog);
const variants = fixtureCatalog[0]!.variants.filter((v) => v.available);

/** A two-line confirmed cart from the fixture backend (S×2, M×1). */
const twoLineCart = async (): Promise<Cart> => {
  const created = await commerce.createCart("USD");
  if (created.kind !== "ok") throw new Error("createCart failed");
  const id = created.value.id;
  await commerce.addLine(id, { variantId: variants[0]!.id, quantity: 2 });
  const r = await commerce.addLine(id, { variantId: variants[1]!.id, quantity: 1 });
  if (r.kind !== "ok") throw new Error("addLine failed");
  return r.value;
};

describe("the optimistic reducer is a pure state machine", () => {
  it("init mirrors the confirmed cart with nothing pending", async () => {
    const cart = await twoLineCart();
    const { view } = init(cart);
    expect(view.itemCount).toBe(3);
    expect(view.settling).toBe(false);
    expect(view.lines.every((l) => !l.pending)).toBe(true);
    expect(view.total).toBe(cart.total); // same Money value, not a copy computed here
  });

  it("an optimistic quantity change touches counts and flags, never money", async () => {
    const cart = await twoLineCart();
    const state = init(cart);
    const targetId = cart.lines[0]!.id;
    const next = optimisticQuantity(state, targetId, 5);

    const line = next.view.lines.find((l) => l.id === targetId)!;
    expect(line.quantity).toBe(5);
    expect(line.pending).toBe(true);
    expect(next.view.settling).toBe(true);
    expect(next.view.itemCount).toBe(6); // 5 + 1
    // money is still the confirmed cart's — no optimistic re-pricing
    expect(next.view.subtotal).toBe(cart.subtotal);
    expect(next.view.total).toBe(cart.total);
    expect(line.lineTotal).toBe(cart.lines[0]!.lineTotal);
    // the confirmed cart is untouched
    expect(next.confirmed).toBe(cart);
  });

  it("an optimistic remove hides the line but keeps confirmed totals", async () => {
    const cart = await twoLineCart();
    const state = init(cart);
    const targetId = cart.lines[0]!.id;
    const next = optimisticRemove(state, targetId);
    expect(next.view.lines.find((l) => l.id === targetId)).toBeUndefined();
    expect(next.view.itemCount).toBe(1);
    expect(next.view.total).toBe(cart.total); // stale-but-honest until the server answers
  });

  it("reconcile adopts the server cart as the new truth", async () => {
    const first = await twoLineCart();
    const state = optimisticRemove(init(first), first.lines[0]!.id);
    // pretend the server confirmed a smaller cart
    const server = await twoLineCart();
    const settled = reconcile(server);
    expect(settled.confirmed).toBe(server);
    expect(settled.view.total).toBe(server.total);
    expect(settled.view.settling).toBe(false);
    expect(state.view.settling).toBe(true); // the pre-reconcile state is independent
  });

  it("rollback restores the confirmed view and clears settling", async () => {
    const cart = await twoLineCart();
    const dirtied = optimisticQuantity(init(cart), cart.lines[0]!.id, 9);
    const back = rollback(dirtied);
    expect(back.view.settling).toBe(false);
    expect(back.view.itemCount).toBe(3);
    expect(back.view.lines.every((l) => !l.pending)).toBe(true);
    expect(back.view.total).toBe(cart.total);
  });

  it("leaves its input state deeply untouched", async () => {
    const cart = await twoLineCart();
    const state = init(cart);
    const before = JSON.stringify(state);
    optimisticQuantity(state, cart.lines[0]!.id, 7);
    optimisticRemove(state, cart.lines[0]!.id);
    rollback(state);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("money is backend-derived — no client arithmetic", () => {
  const cartFiles = srcFiles().filter(
    (f) =>
      f.path.startsWith("src/app/components/cart/") ||
      f.path === "src/app/functions/optimistic.ts",
  );

  it("finds the cart surface to audit", () => {
    expect(cartFiles.length).toBeGreaterThanOrEqual(2);
  });

  it("no cart file reaches into Money's `.amount` (only the kernel may)", () => {
    for (const f of cartFiles) {
      const code = stripCommentsAndStrings(f.text);
      expect(/\.amount\b/.test(code), `${f.path} touches .amount — that is money arithmetic`).toBe(
        false,
      );
    }
  });

  it("the cart island renders money only through Money.format", () => {
    const island = cartFiles.find((f) => f.path.endsWith("CartIsland.tsx"));
    expect(island, "CartIsland.tsx present").toBeDefined();
    if (!island) return;
    const money = (island.text.match(/Money\.format\(/g) ?? []).length;
    const raw = stripCommentsAndStrings(island.text).match(/\{Money\.format\(/g) ?? [];
    expect(money).toBeGreaterThanOrEqual(4); // unit, line total, subtotal, total
    expect(raw.length).toBeGreaterThan(0);
  });
});

describe("totals come from the latest server response", () => {
  it("after reconcile the summary equals the server cart's own fields", async () => {
    const server = await twoLineCart();
    const { view } = reconcile(server);
    expect(Money.format(view.subtotal)).toBe(Money.format(server.subtotal));
    expect(Money.format(view.total)).toBe(Money.format(server.total));
  });
});
