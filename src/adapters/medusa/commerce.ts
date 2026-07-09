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
import { mapProduct, mapCart } from "./mapping";

/** The SDK-facing seam: the two Store product reads the catalog needs. */
export interface CatalogSource {
  listProducts(): Promise<ReadonlyArray<HttpTypes.StoreProduct>>;
  getProductByHandle(handle: string): Promise<HttpTypes.StoreProduct | undefined>;
}

/** The SDK-facing cart seam: raw Store carts in and out; mapping stays pure. The
 *  region (hence currency) is baked into the source's config at construction. */
export interface CartSource {
  create(): Promise<HttpTypes.StoreCart>;
  retrieve(id: string): Promise<HttpTypes.StoreCart | undefined>;
  addLine(id: string, variantId: string, quantity: number): Promise<HttpTypes.StoreCart>;
  updateLine(id: string, lineId: string, quantity: number): Promise<HttpTypes.StoreCart>;
  removeLine(id: string, lineId: string): Promise<HttpTypes.StoreCart>;
}

export interface MedusaCommerceDeps {
  readonly source: CatalogSource;
  readonly resolveArtwork: (handle: string) => DesignDef | undefined;
  readonly currencyCode: string;
  /** Present once the Store cart endpoints are wired (guest-checkout §8). */
  readonly cart?: CartSource;
}

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** HTTP status the Medusa js-sdk attaches to a thrown FetchError, if any. */
const statusOf = (e: unknown): number | undefined => {
  const s = (e as { status?: unknown }).status;
  return typeof s === "number" ? s : undefined;
};

/** A thrown SDK error → the right CommerceError value; nothing escapes the ring.
 *  4xx the buyer can act on (bad request / conflict / unprocessable) → UserError;
 *  404 → NotFound; everything else (5xx, network) → Unavailable. */
const translate = (e: unknown): CommerceError => {
  const status = statusOf(e);
  if (status === 404) return CommerceError.notFound(messageOf(e));
  if (status === 400 || status === 409 || status === 422)
    return CommerceError.userError(messageOf(e));
  return CommerceError.unavailable(messageOf(e));
};

export const makeMedusaCommerce = (deps: MedusaCommerceDeps): CommercePort => {
  const { source, resolveArtwork, cart } = deps;

  /** Join Store data with the manifest artwork; missing artwork → NotFound. */
  const join = (store: HttpTypes.StoreProduct): Result<CommerceError, Product> => {
    const artwork = resolveArtwork(store.handle);
    if (!artwork) return err(CommerceError.notFound(store.handle));
    return mapProduct(store, artwork);
  };

  /** Run a cart-source call, mapping the raw Store cart and translating any throw. */
  const withCart = async (
    run: (c: CartSource) => Promise<HttpTypes.StoreCart | undefined>,
    missing: string,
  ): CommerceResult<Cart> => {
    if (!cart) return err(CommerceError.unavailable("cart source not configured"));
    try {
      const store = await run(cart);
      return store ? mapCart(store) : err(CommerceError.notFound(missing));
    } catch (e) {
      return err(translate(e));
    }
  };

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

    createCart(): CommerceResult<Cart> {
      // The region (and thus currencyCode) is fixed by the source config.
      return withCart((c) => c.create(), "cart");
    },
    getCart(id): CommerceResult<Cart> {
      return withCart((c) => c.retrieve(id), id);
    },
    addLine(id, line: AddLineInput): CommerceResult<Cart> {
      return withCart((c) => c.addLine(id, line.variantId, line.quantity), id);
    },
    updateLine(id, lineId, quantity): CommerceResult<Cart> {
      return withCart((c) => c.updateLine(id, lineId, quantity), id);
    },
    removeLine(id, lineId): CommerceResult<Cart> {
      return withCart((c) => c.removeLine(id, lineId), id);
    },
  };
};
