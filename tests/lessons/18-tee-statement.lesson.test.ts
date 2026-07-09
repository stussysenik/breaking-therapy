/**
 * @concept The tee page — a server component in `statement` mode for one product.
 *   The mental-health message is the display headline (semantic <h1> under the
 *   WebGL SDF layer), the parametric artwork is inline SVG, size selection is a
 *   native radio form (unavailable sizes disabled, never hidden), and one add-to-
 *   cart form posts the chosen variant. An unknown handle is a 404 statement, not
 *   a thrown error.
 * @why Native HTML does the work: the form posts without scripts, the heading is
 *   real text before any GL mounts, and the port resolves the handle to a typed
 *   value so the not-found path is a rendered statement, not an exception.
 * @done A known handle renders the statement heading, inline artwork, four size
 *   radios with the sold-out one disabled-and-present, and an add-to-cart form
 *   carrying the variant; an unknown handle renders the 404 statement page.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { makeFixtureCommerce, fixtureCatalog } from "@adapters/fixture";
import { TeePage } from "@app/pages/TeePage";

const commerce = makeFixtureCommerce(fixtureCatalog);
const count = (haystack: string, needle: RegExp) => haystack.match(needle)?.length ?? 0;
const render = async (handle: string) =>
  renderToStaticMarkup(await TeePage({ commerce, handle }));

const sample = fixtureCatalog[0]!; // boundaries-are-love

describe("tee statement page", () => {
  it("renders the statement heading, inline artwork, and add-to-cart form", async () => {
    const html = await render(String(sample.handle));
    expect(html).toContain('data-story-mode="statement"');
    expect(html).toContain("<h1");
    expect(html).toContain(sample.statement);
    expect(count(html, /<svg/g)).toBeGreaterThanOrEqual(1);
    expect(html).toContain('method="post"');
    expect(html).toContain(`value="${String(sample.handle)}"`); // hidden handle field
    expect(html).toContain("$38.00");
  });

  it("offers every size as a radio, with the sold-out one disabled and still present", async () => {
    const html = await render(String(sample.handle));
    expect(count(html, /name="variantId"/g)).toBe(sample.variants.length);
    const soldOut = sample.variants.find((v) => !v.available)!;
    expect(count(html, /disabled=""/g)).toBe(1); // exactly the one unavailable size
    expect(html).toContain(`value="${soldOut.id}"`); // disabled, not hidden
  });

  it("an unknown handle renders the 404 statement, never a throw", async () => {
    let html = "";
    await expect(
      (async () => {
        html = await render("no-such-tee");
      })(),
    ).resolves.toBeUndefined();
    expect(html).toContain('data-story-mode="statement"');
    expect(html.toLowerCase()).toContain("broke with therapy");
  });

  it("a malformed handle is a 404 statement, not a crash", async () => {
    const html = await render("Not A Handle!");
    expect(html.toLowerCase()).toContain("broke with therapy");
  });
});
