// The ONLY module that imports @medusajs/js-sdk. It turns SDK Store calls into
// the CatalogSource seam commerce.ts depends on — nothing else in src/ ever sees
// the SDK (the onion audit enforces this). region_id supplies the pricing context
// so variants come back with a calculated_price.
import Medusa from "@medusajs/js-sdk";
import type { HttpTypes } from "@medusajs/types";
import type { CartSource, CatalogSource } from "./commerce";

export interface MedusaSourceConfig {
  readonly baseUrl: string;
  readonly publishableKey: string;
  readonly regionId: string;
}

// Variants with their calculated price + option values, so mapProduct has all it needs.
const FIELDS = "*variants,*variants.calculated_price,*variants.options,*options,*options.values";
// Line items populated with their computed titles + totals, so mapCart has all it needs.
const CART_FIELDS = "*items,*items.product,*items.variant";

/** One SDK client, both seams. The single point that touches @medusajs/js-sdk. */
export const medusaSource = (config: MedusaSourceConfig): CatalogSource & CartSource => {
  const sdk = new Medusa({ baseUrl: config.baseUrl, publishableKey: config.publishableKey });
  const query: HttpTypes.StoreProductListParams = {
    fields: FIELDS,
    region_id: config.regionId,
    limit: 100,
  };
  const cartQuery = { fields: CART_FIELDS };
  return {
    async listProducts() {
      const { products } = await sdk.store.product.list(query);
      return products;
    },
    async getProductByHandle(handle) {
      const { products } = await sdk.store.product.list({ ...query, handle, limit: 1 });
      return products.at(0);
    },
    async create() {
      const { cart } = await sdk.store.cart.create({ region_id: config.regionId }, cartQuery);
      return cart;
    },
    async retrieve(id) {
      const { cart } = await sdk.store.cart.retrieve(id, cartQuery);
      return cart;
    },
    async addLine(id, variantId, quantity) {
      const { cart } = await sdk.store.cart.createLineItem(
        id,
        { variant_id: variantId, quantity },
        cartQuery,
      );
      return cart;
    },
    async updateLine(id, lineId, quantity) {
      const { cart } = await sdk.store.cart.updateLineItem(id, lineId, { quantity }, cartQuery);
      return cart;
    },
    async removeLine(id, lineId) {
      const res = await sdk.store.cart.deleteLineItem(id, lineId);
      // The delete response carries the reparented cart; re-read if it was omitted.
      return res.parent ?? (await sdk.store.cart.retrieve(id, cartQuery)).cart;
    },
  };
};
