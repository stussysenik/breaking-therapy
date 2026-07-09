/**
 * @concept The drops page — a server component in `gallery` story mode that
 *   queries the CommercePort and renders the whole launch drop: every product's
 *   statement, backend-formatted price, and inline parametric artwork. No client
 *   JS; the catalog arrives as typed kernel ADTs, never `any`.
 * @why "The page IS the message." The drop is one gallery of statements on paper.
 *   Rendering it server-side through the port (fixture here, Medusa in prod) keeps
 *   the whole catalog path testable with no network and proves the artwork,
 *   pricing, and copy all flow from one typed source.
 * @done With the fixture adapter the page renders 12 inline SVGs and each
 *   product's statement + formatted price under a single gallery layout; an empty
 *   collection renders the brand's "nothing to break yet" statement, no grid.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { makeFixtureCommerce, fixtureCatalog } from "@adapters/fixture";
import { DropsPage } from "@app/pages/DropsPage";

const count = (haystack: string, needle: RegExp) => haystack.match(needle)?.length ?? 0;
const render = async (commerce: Parameters<typeof DropsPage>[0]["commerce"]) =>
  renderToStaticMarkup(await DropsPage({ commerce }));

describe("drops page", () => {
  it("renders the full drop as one gallery with an inline SVG per product", async () => {
    const html = await render(makeFixtureCommerce(fixtureCatalog));
    expect(html).toContain('data-story-mode="gallery"');
    expect(count(html, /data-story-mode=/g)).toBe(1);
    expect(count(html, /<svg/g)).toBe(fixtureCatalog.length);
    expect(fixtureCatalog.length).toBe(12);
  });

  it("shows each product's statement and its backend-formatted price", async () => {
    const html = await render(makeFixtureCommerce(fixtureCatalog));
    for (const product of fixtureCatalog) {
      expect(html).toContain(product.statement);
      expect(html).toContain(`/tees/${product.handle}`);
    }
    expect(html).toContain("$38.00"); // Money.format, never client arithmetic
  });

  it("an empty drop renders the brand statement, not an empty grid", async () => {
    const html = await render(makeFixtureCommerce([]));
    expect(html).toContain('data-story-mode="gallery"');
    expect(count(html, /<svg/g)).toBe(0);
    expect(html.toLowerCase()).toContain("nothing to break yet");
  });
});
