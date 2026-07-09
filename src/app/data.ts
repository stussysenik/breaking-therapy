// Worker-safe catalog source. The Node fixture (`fixtureCatalog`) reads designs/
// off disk, which the Cloudflare Worker runtime can't do — so here the 12 manifests
// are pulled in through Vite's glob import (bundled at build time) and mapped with
// the same pure `buildCatalog`. This is the fixture CommercePort's data for local
// dev and the public demo deploy, until the Medusa adapter takes over.
import { buildCatalog } from "@adapters/fixture/catalog";
import { makeFixtureCommerce } from "@adapters/fixture";
import type { RawDesign } from "@kernel/design";
import type { CommercePort } from "@ports/commerce";

const manifests = import.meta.glob<RawDesign>("../../designs/*.json", {
  eager: true,
  import: "default",
});

/** The 12 launch designs as Products, sorted by handle for stable ordering. */
export const catalog = buildCatalog(
  Object.keys(manifests)
    .sort()
    .map((k) => manifests[k] as RawDesign),
);

/** The fixture-backed CommercePort used by the worker when COMMERCE=fixture. */
export const fixtureCommerce = (): CommercePort => makeFixtureCommerce(catalog);
