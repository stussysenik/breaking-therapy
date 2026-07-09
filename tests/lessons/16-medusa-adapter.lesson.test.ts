/**
 * @concept The Medusa adapter — onion ring L3. `@medusajs/js-sdk` lives ONLY
 *   here; Store API JSON is turned into kernel ADTs by pure, I/O-free mapping
 *   functions, and the port implementation translates every SDK failure into a
 *   CommerceError value. Amounts arrive as decimal major units and are converted
 *   to Money's minor units by the currency's own exponent.
 * @why Pages depend on the port, never the SDK. Quarantining the SDK to one ring
 *   and keeping the mapping pure means the whole catalog path is testable with
 *   recorded JSON — no network, no live backend — and a backend hiccup surfaces
 *   as a typed value the page can render, not an exception that escapes a layer.
 * @done mapProduct turns recorded Store JSON into a readonly Product (branded
 *   handle, size variants, availability from inventory/backorder, from-price as
 *   cheapest variant, injected artwork); unpriced variants map to an error value;
 *   the SDK import is quarantined; a throwing source yields Unavailable, no throw.
 */
import { describe, expect, it } from "vitest";
import type { HttpTypes } from "@medusajs/types";
import { Money } from "@kernel/model";
import { fixtureCatalog } from "@adapters/fixture";
import { mapProduct } from "@adapters/medusa/mapping";
import { makeMedusaCommerce, type CatalogSource } from "@adapters/medusa/commerce";
import { srcFiles } from "./_support";
import recorded from "../fixtures/medusa/store-product.json" with { type: "json" };

const storeProduct = recorded as unknown as HttpTypes.StoreProduct;
const artwork = fixtureCatalog[0]!.artwork; // the boundaries-are-love design

describe("Money.fromMajor — decimal backend amounts → minor units by exponent", () => {
  it("scales by the currency's own exponent (USD×100, JPY×1)", () => {
    const usd = Money.fromMajor(38, "USD");
    const jpy = Money.fromMajor(3800, "JPY");
    const cents = Money.fromMajor(38.5, "USD");
    if (usd.kind === "ok") expect(usd.value.amount).toBe(3800);
    if (jpy.kind === "ok") expect(jpy.value.amount).toBe(3800);
    if (cents.kind === "ok") expect(cents.value.amount).toBe(3850);
  });
});

describe("mapProduct — pure Store JSON → kernel Product", () => {
  it("maps handle, title, variants, from-price, and the injected artwork", () => {
    const r = mapProduct(storeProduct, artwork);
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(String(r.value.handle)).toBe("boundaries-are-love");
    expect(r.value.variants.map((v) => v.size)).toEqual(["S", "M", "L", "XL"]);
    expect(r.value.price.amount).toBe(3800); // cheapest of 38/38/42/38 → $38.00
    expect(r.value.artwork).toBe(artwork);
    expect(r.value.statement).toBe(artwork.statement);
  });

  it("derives availability from inventory, manage_inventory, and backorder", () => {
    const r = mapProduct(storeProduct, artwork);
    if (r.kind !== "ok") return;
    const by = Object.fromEntries(r.value.variants.map((v) => [v.size, v.available]));
    expect(by["S"]).toBe(true); // managed, qty 12
    expect(by["M"]).toBe(true); // unmanaged → always in stock
    expect(by["L"]).toBe(true); // qty 0 but backorder allowed
    expect(by["XL"]).toBe(false); // managed, qty 0, no backorder
  });

  it("an unpriced variant maps to an error value, never a throw", () => {
    const broken = {
      ...storeProduct,
      variants: [{ ...storeProduct.variants![0]!, calculated_price: undefined }],
    } as unknown as HttpTypes.StoreProduct;
    let result: ReturnType<typeof mapProduct> | undefined;
    expect(() => {
      result = mapProduct(broken, artwork);
    }).not.toThrow();
    expect(result?.kind).toBe("err");
    if (result?.kind === "err") expect(result.error.kind).toBe("unavailable");
  });

  it("is pure — same input maps to a deep-equal result and mutates nothing", () => {
    const before = JSON.stringify(storeProduct);
    const a = mapProduct(storeProduct, artwork);
    const b = mapProduct(storeProduct, artwork);
    expect(a).toEqual(b);
    expect(JSON.stringify(storeProduct)).toBe(before);
  });
});

describe("SDK quarantine + error translation", () => {
  it("@medusajs/js-sdk is imported only inside src/adapters/medusa/", () => {
    for (const f of srcFiles()) {
      const importsSdk = /from\s*["']@medusajs\/js-sdk/.test(f.text);
      if (importsSdk)
        expect(f.path.startsWith("src/adapters/medusa/"), `${f.path} imports the SDK`).toBe(true);
    }
  });

  it("a throwing catalog source surfaces Unavailable, never a throw", async () => {
    const throwing: CatalogSource = {
      listProducts: () => Promise.reject(new Error("network down")),
      getProductByHandle: () => Promise.reject(new Error("network down")),
    };
    const port = makeMedusaCommerce({
      source: throwing,
      resolveArtwork: () => artwork,
      currencyCode: "USD",
    });
    const list = await port.listProducts();
    expect(list.kind).toBe("err");
    if (list.kind === "err") expect(list.error.kind).toBe("unavailable");
  });

  it("joins a source product with its artwork into a typed Product", async () => {
    const source: CatalogSource = {
      listProducts: () => Promise.resolve([storeProduct]),
      getProductByHandle: () => Promise.resolve(storeProduct),
    };
    const port = makeMedusaCommerce({ source, resolveArtwork: () => artwork, currencyCode: "USD" });
    const list = await port.listProducts();
    expect(list.kind).toBe("ok");
    if (list.kind === "ok") expect(list.value.length).toBe(1);
  });
});
