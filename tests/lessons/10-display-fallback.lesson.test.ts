/**
 * @concept The display headline's baseline rendering IS the semantic HTML: a real
 *   `<h1>`/`<h2>` carrying the exact statement text, always server-rendered. The
 *   drei/troika SDF `<Text>` that draws the same string in the calligraphic face
 *   is aria-hidden decoration layered on top — never a replacement, never in the
 *   accessibility tree.
 * @why "The HTML text is always real." If WebGL2 is missing, the GL context fails,
 *   or the user asked for reduced motion on a metered connection, the island never
 *   mounts — and the page must be indistinguishable from correct, not an error
 *   state. A static server render (no GL) is exactly that failure path, so the
 *   heading must survive it verbatim.
 * @done The heading renders with the exact text and no `<canvas>`; level selects
 *   h1/h2; the decoration is aria-hidden; the no-island render leaves the heading
 *   HTML intact.
 */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DisplayHeadline } from "@app/components/webgl/DisplayHeadline";

describe("display headline — HTML text is the baseline, canvas is decoration", () => {
  it("renders a real semantic heading with the exact text and no GL", () => {
    const html = renderToStaticMarkup(h(DisplayHeadline, { children: "least interactive" }));
    expect(html).toMatch(/<h1[\s>]/);
    expect(html).toContain("least interactive");
    expect(html.toLowerCase()).not.toContain("<canvas");
  });

  it("level 2 renders an <h2>", () => {
    const html = renderToStaticMarkup(h(DisplayHeadline, { children: "the drop", level: 2 }));
    expect(html).toMatch(/<h2[\s>]/);
    expect(html).toContain("the drop");
  });

  it("the WebGL decoration is hidden from the accessibility tree", () => {
    const html = renderToStaticMarkup(h(DisplayHeadline, { children: "quiet luxury" }));
    expect(html).toContain("aria-hidden");
  });

  it("the failure path (island never mounts) leaves the heading HTML intact", () => {
    // A static render is the no-GL failure path by construction.
    const html = renderToStaticMarkup(h(DisplayHeadline, { children: "still here" }));
    expect(html).toMatch(/<h1[\s>]/);
    expect(html).toContain("still here");
  });
});
