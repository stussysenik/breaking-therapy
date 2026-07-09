// The Medusa CommercePort implementation — SDK-free by design. It depends on a
// CatalogSource seam (the SDK client lives in source.ts) and on a handle→artwork
// resolver, so the join and every SDK-failure→CommerceError translation are pure
// and unit-testable with a fake source. Cart methods are honest placeholders; the
// cart lifecycle is wired through the port in guest-checkout (§8).
import { type Result, ok, err } from "@kernel/core/result";
import { CommerceError } from "@kernel/model";
import type { Cart, Product } from "@kernel/model";
import type { DesignDef } from "@kernel/design";
import type { HttpTypes } from "@medusajs/types";
import type { AddLineInput, CommercePort, CommerceResult } from "@ports/commerce";
import { mapProduct } from "./mapping";

/** The SDK-facing seam: the two Store product reads the catalog needs. */
export interface CatalogSource {
  listProducts(): Promise<ReadonlyArray<HttpTypes.StoreProduct>>;
  getProductByHandle(handle: string): Promise<HttpTypes.StoreProduct | undefined>;
}

export interface MedusaCommerceDeps {
  readonly source: CatalogSource;
  readonly resolveArtwork: (handle: string) => DesignDef | undefined;
  readonly currencyCode: string;
}

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export const makeMedusaCommerce = (deps: MedusaCommerceDeps): CommercePort => {
  const { source, resolveArtwork } = deps;

  /** Join Store data with the manifest artwork; missing artwork → NotFound. */
  const join = (store: HttpTypes.StoreProduct): Result<CommerceError, Product> => {
    const artwork = resolveArtwork(store.handle);
    if (!artwork) return err(CommerceError.notFound(store.handle));
    return mapProduct(store, artwork);
  };

  const pending = (detail: string): Result<CommerceError, Cart> =>
    err(CommerceError.unavailable(`cart wiring lands in guest-checkout (§8): ${detail}`));

  return {
    async listProducts(): CommerceResult<ReadonlyArray<Product>> {
      try {
        const stores = await source.listProducts();
        const products: Product[] = [];
        for (const s of stores) {
          const r = join(s);
          if (r.kind === "ok") products.push(r.value); // skip unrenderable products, not the whole drop
        }
        return ok(products);
      } catch (e) {
        return err(CommerceError.unavailable(messageOf(e)));
      }
    },

    async getProduct(handle): CommerceResult<Product> {
      try {
        const store = await source.getProductByHandle(handle);
        return store ? join(store) : err(CommerceError.notFound(handle));
      } catch (e) {
        return err(CommerceError.unavailable(messageOf(e)));
      }
    },

    createCart(currencyCode): CommerceResult<Cart> {
      return Promise.resolve(pending(`create ${currencyCode}`));
    },
    getCart(id): CommerceResult<Cart> {
      return Promise.resolve(pending(`get ${id}`));
    },
    addLine(id, line: AddLineInput): CommerceResult<Cart> {
      return Promise.resolve(pending(`add ${line.variantId}×${line.quantity} to ${id}`));
    },
    updateLine(id, lineId, quantity): CommerceResult<Cart> {
      return Promise.resolve(pending(`update ${lineId}→${quantity} in ${id}`));
    },
    removeLine(id, lineId): CommerceResult<Cart> {
      return Promise.resolve(pending(`remove ${lineId} from ${id}`));
    },
  };
};
