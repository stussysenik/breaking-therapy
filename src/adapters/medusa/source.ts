// The ONLY module that imports @medusajs/js-sdk. It turns SDK Store calls into
// the CatalogSource seam commerce.ts depends on — nothing else in src/ ever sees
// the SDK (the onion audit enforces this). region_id supplies the pricing context
// so variants come back with a calculated_price.
import Medusa from "@medusajs/js-sdk";
import type { HttpTypes } from "@medusajs/types";
import type { CatalogSource } from "./commerce";

export interface MedusaSourceConfig {
  readonly baseUrl: string;
  readonly publishableKey: string;
  readonly regionId: string;
}

// Variants with their calculated price + option values, so mapProduct has all it needs.
const FIELDS = "*variants,*variants.calculated_price,*variants.options,*options,*options.values";

export const medusaSource = (config: MedusaSourceConfig): CatalogSource => {
  const sdk = new Medusa({ baseUrl: config.baseUrl, publishableKey: config.publishableKey });
  const query: HttpTypes.StoreProductListParams = {
    fields: FIELDS,
    region_id: config.regionId,
    limit: 100,
  };
  return {
    async listProducts() {
      const { products } = await sdk.store.product.list(query);
      return products;
    },
    async getProductByHandle(handle) {
      const { products } = await sdk.store.product.list({ ...query, handle, limit: 1 });
      return products.at(0);
    },
  };
};
