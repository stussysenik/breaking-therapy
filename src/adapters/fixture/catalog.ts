// Fixture catalog — a small, deterministic set of Products built from real
// manifests via the smart constructors. Used by lessons and local dev so the
// storefront renders before Medusa exists. Anything that fails validation is
// dropped (never thrown); the inputs below are all known-valid.
import { isOk } from "@kernel/core/result";
import { Handle } from "@kernel/core/brand";
import { DesignDef } from "@kernel/design";
import { Money } from "@kernel/model";
import type { Product, Variant } from "@kernel/model";

interface RawFixture {
  readonly handle: string;
  readonly title: string;
  readonly statement: string;
  readonly seed: number;
  readonly topology: { readonly density: number; readonly winding: number; readonly distortion: number };
  readonly currencyCode: string;
  readonly priceAmount: number; // minor units
  readonly sizes: ReadonlyArray<{ readonly size: string; readonly available: boolean }>;
}

const RAW: ReadonlyArray<RawFixture> = [
  {
    handle: "boundaries-are-love",
    title: "Boundaries Are Love — Tee",
    statement: "boundaries are love",
    seed: 88231,
    topology: { density: 9, winding: 0.5, distortion: 0.7 },
    currencyCode: "USD",
    priceAmount: 3800,
    sizes: [
      { size: "S", available: true },
      { size: "M", available: true },
      { size: "L", available: true },
      { size: "XL", available: false },
    ],
  },
  {
    handle: "sit-with-it",
    title: "Sit With It — Tee",
    statement: "sit with it",
    seed: 41902,
    topology: { density: 3, winding: 0, distortion: 0.1 },
    currencyCode: "USD",
    priceAmount: 3800,
    sizes: [
      { size: "S", available: true },
      { size: "M", available: true },
      { size: "L", available: true },
      { size: "XL", available: true },
    ],
  },
];

const buildVariant = (
  handle: string,
  raw: RawFixture["sizes"][number],
  price: Money,
): Variant => ({
  id: `var_${handle}_${raw.size.toLowerCase()}`,
  size: raw.size,
  available: raw.available,
  price,
});

const buildProduct = (raw: RawFixture): Product | undefined => {
  const handle = Handle.make(raw.handle);
  const design = DesignDef.make({ statement: raw.statement, seed: raw.seed, topology: raw.topology });
  const price = Money.make(raw.priceAmount, raw.currencyCode);
  if (!isOk(handle) || !isOk(design) || !isOk(price)) return undefined;
  return {
    handle: handle.value,
    title: raw.title,
    statement: raw.statement,
    artwork: design.value,
    variants: raw.sizes.map((s) => buildVariant(raw.handle, s, price.value)),
    price: price.value,
  };
};

/** The committed fixture catalog — every entry above is valid, so all build. */
export const fixtureCatalog: ReadonlyArray<Product> = RAW.map(buildProduct).filter(
  (p): p is Product => p !== undefined,
);
