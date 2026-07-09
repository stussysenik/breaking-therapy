// The catalog domain: a Product is one tee — its statement, the parametric
// DesignDef that draws its artwork, its size Variants, and a from-price. All
// readonly; the artwork travels with the product so a page can render the SVG
// without a second lookup.
import type { Handle } from "../core/brand";
import type { DesignDef } from "../design/definition";
import type { Money } from "./money";

export interface Variant {
  readonly id: string; // opaque backend variant id
  readonly size: string; // "S" | "M" | "L" | "XL" — carried as text, not parsed
  readonly available: boolean;
  readonly price: Money;
}

export interface Product {
  readonly handle: Handle;
  readonly title: string;
  readonly statement: string;
  readonly artwork: DesignDef;
  readonly variants: ReadonlyArray<Variant>;
  readonly price: Money; // from-price (cheapest / first variant)
}
