// Fixture catalog — the 12 launch designs as Products, built from the committed
// manifests (the single source of truth) so lessons and local dev render the real
// drop before Medusa exists. Node/dev-only: it reads designs/ from disk; production
// catalog data comes from the Medusa adapter. Commerce fields (title/price/sizes)
// are synthesized here — Medusa owns them for real. Invalid manifests are skipped,
// never thrown.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { isOk } from "@kernel/core/result";
import { Handle } from "@kernel/core/brand";
import { DesignDef, type RawDesign } from "@kernel/design";
import { Money } from "@kernel/model";
import type { Product, Variant } from "@kernel/model";

const DESIGNS = fileURLToPath(new URL("../../../designs", import.meta.url));
const CURRENCY = "USD";
const PRICE = 3800; // $38.00 flat across the drop
const SIZES: ReadonlyArray<{ readonly size: string; readonly available: boolean }> = [
  { size: "S", available: true },
  { size: "M", available: true },
  { size: "L", available: true },
  { size: "XL", available: false }, // one sold-out size so the disabled path is real
];

const titleize = (s: string): string => `${s.replace(/\b\w/g, (c) => c.toUpperCase())} — Tee`;

const buildVariant = (
  handle: string,
  s: { readonly size: string; readonly available: boolean },
  price: Money,
): Variant => ({
  id: `var_${handle}_${s.size.toLowerCase()}`,
  size: s.size,
  available: s.available,
  price,
});

const buildProduct = (raw: RawDesign): Product | undefined => {
  const rawHandle = raw.handle;
  if (!rawHandle) return undefined;
  const handle = Handle.make(rawHandle);
  const design = DesignDef.make(raw);
  const price = Money.make(PRICE, CURRENCY);
  if (!isOk(handle) || !isOk(design) || !isOk(price)) return undefined;
  return {
    handle: handle.value,
    title: titleize(raw.statement),
    statement: raw.statement,
    artwork: design.value,
    variants: SIZES.map((s) => buildVariant(rawHandle, s, price.value)),
    price: price.value,
  };
};

/** Pure manifest→Product mapping, worker-safe (no disk I/O). The worker feeds it
 *  the 12 manifests via Vite glob import; the Node fixture path feeds it disk reads. */
export const buildCatalog = (raws: ReadonlyArray<RawDesign>): ReadonlyArray<Product> =>
  raws.map(buildProduct).filter((p): p is Product => p !== undefined);

const loadManifests = (): ReadonlyArray<RawDesign> => {
  let names: string[];
  try {
    names = readdirSync(DESIGNS);
  } catch {
    return [];
  }
  const out: RawDesign[] = [];
  for (const name of names.sort()) {
    if (!name.endsWith(".json")) continue;
    try {
      out.push(JSON.parse(readFileSync(join(DESIGNS, name), "utf8")) as RawDesign);
    } catch {
      // skip an unreadable/invalid manifest rather than crash the catalog
    }
  }
  return out;
};

/** The 12 launch designs, sorted by handle for deterministic ordering. */
export const fixtureCatalog: ReadonlyArray<Product> = buildCatalog(loadManifests());
