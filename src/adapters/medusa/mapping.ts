// Pure Store-API → kernel mapping. No I/O, no SDK — just recorded JSON shapes in,
// readonly ADTs out. Medusa quotes decimal major units and lowercase currency
// codes; Money.fromMajor handles the exponent. Artwork isn't in Medusa (topology
// lives in the design manifests) so it's injected and joined by handle upstream.
import { type Result, ok, err } from "@kernel/core/result";
import { Handle, CartId } from "@kernel/core/brand";
import { Money, CommerceError } from "@kernel/model";
import type { Cart, CartLine, Order, Product, Variant } from "@kernel/model";
import type { DesignDef } from "@kernel/design";
import type { HttpTypes } from "@medusajs/types";

/** A variant is sellable if inventory isn't managed, backorder is allowed, or
 *  managed stock is positive. Mirrors Medusa's own availability semantics. */
const isAvailable = (v: HttpTypes.StoreProductVariant): boolean =>
  v.manage_inventory === false || v.allow_backorder === true || (v.inventory_quantity ?? 0) > 0;

const mapVariant = (v: HttpTypes.StoreProductVariant): Result<CommerceError, Variant> => {
  const cp = v.calculated_price;
  if (!cp || cp.calculated_amount === null || !cp.currency_code)
    return err(CommerceError.unavailable(`variant ${v.id} has no calculated price`));
  const price = Money.fromMajor(cp.calculated_amount, cp.currency_code.toUpperCase());
  if (price.kind === "err") return err(CommerceError.unavailable(price.error.reason));
  return ok({
    id: v.id,
    size: v.title ?? "OS",
    available: isAvailable(v),
    price: price.value,
  });
};

/** Recorded Store product + its design manifest → the app's readonly Product. */
export const mapProduct = (
  store: HttpTypes.StoreProduct,
  artwork: DesignDef,
): Result<CommerceError, Product> => {
  const handle = Handle.make(store.handle);
  if (handle.kind === "err")
    return err(CommerceError.unavailable(`unmappable handle: ${store.handle}`));

  const rawVariants = store.variants ?? [];
  if (rawVariants.length === 0)
    return err(CommerceError.unavailable(`product ${store.handle} has no variants`));

  const variants: Variant[] = [];
  for (const v of rawVariants) {
    const mapped = mapVariant(v);
    if (mapped.kind === "err") return mapped;
    variants.push(mapped.value);
  }

  const cheapest = variants.reduce<Variant | undefined>(
    (lo, v) => (!lo || v.price.amount < lo.price.amount ? v : lo),
    undefined,
  );
  if (!cheapest) return err(CommerceError.unavailable(`product ${store.handle} has no priced variant`));

  return ok({
    handle: handle.value,
    title: store.title,
    statement: artwork.statement, // the design manifest is the single source of the statement
    artwork,
    variants,
    price: cheapest.price,
  });
};

/** Medusa quotes cart amounts as decimal major units in a lowercase currency. */
const money = (amount: number, currencyCode: string): Result<CommerceError, Money> => {
  const m = Money.fromMajor(amount, currencyCode.toUpperCase());
  return m.kind === "ok" ? ok(m.value) : err(CommerceError.unavailable(m.error.reason));
};

const mapLine = (
  item: HttpTypes.StoreCartLineItem,
  currencyCode: string,
): Result<CommerceError, CartLine> => {
  if (!item.variant_id)
    return err(CommerceError.unavailable(`cart line ${item.id} has no variant`));
  const unit = money(item.unit_price, currencyCode);
  if (unit.kind === "err") return unit;
  // Prefer the backend's own line total; fall back to unit×qty only if omitted.
  const rawTotal = item.item_total ?? item.total;
  const times = Money.times(unit.value, item.quantity);
  const lineTotal =
    rawTotal === undefined
      ? times.kind === "ok"
        ? ok<Money, CommerceError>(times.value)
        : err<CommerceError, Money>(CommerceError.unavailable(times.error.reason))
      : money(rawTotal, currencyCode);
  if (lineTotal.kind === "err") return lineTotal;
  return ok({
    id: item.id,
    variantId: item.variant_id,
    title: item.product_title ?? item.title,
    size: item.variant_title ?? item.title,
    quantity: item.quantity,
    unitPrice: unit.value,
    lineTotal: lineTotal.value,
  });
};

/** Recorded Store cart JSON → the app's readonly Cart. Totals are the backend's
 *  own subtotal/total fields — the only sanctioned source of displayed money. */
export const mapCart = (store: HttpTypes.StoreCart): Result<CommerceError, Cart> => {
  const id = CartId.make(store.id);
  if (id.kind === "err") return err(CommerceError.unavailable(`unmappable cart id: ${store.id}`));
  const cc = store.currency_code;

  const lines: CartLine[] = [];
  for (const item of store.items ?? []) {
    const mapped = mapLine(item, cc);
    if (mapped.kind === "err") return mapped;
    lines.push(mapped.value);
  }

  const subtotal = money(store.subtotal, cc);
  if (subtotal.kind === "err") return subtotal;
  const total = money(store.total, cc);
  if (total.kind === "err") return total;

  return ok({
    id: id.value,
    currencyCode: cc.toUpperCase(),
    lines,
    subtotal: subtotal.value,
    total: total.value,
  });
};

/** Recorded Store order JSON → the app's readonly Order. Total is the backend's. */
export const mapOrder = (store: HttpTypes.StoreOrder): Result<CommerceError, Order> => {
  const total = money(store.total, store.currency_code);
  if (total.kind === "err") return total;
  return ok({ id: store.id, total: total.value });
};
