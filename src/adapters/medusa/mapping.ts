// Pure Store-API → kernel mapping. No I/O, no SDK — just recorded JSON shapes in,
// readonly ADTs out. Medusa quotes decimal major units and lowercase currency
// codes; Money.fromMajor handles the exponent. Artwork isn't in Medusa (topology
// lives in the design manifests) so it's injected and joined by handle upstream.
import { type Result, ok, err } from "@kernel/core/result";
import { Handle } from "@kernel/core/brand";
import { Money, CommerceError } from "@kernel/model";
import type { Product, Variant } from "@kernel/model";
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
