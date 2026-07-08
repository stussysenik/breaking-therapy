/**
 * @concept One storytelling mode per route. <StoryPage mode> renders exactly one
 *   layout keyed by a mode ADT; two on a page is a design error that degrades
 *   gracefully rather than rendering two competing narratives.
 * @why "One statement per page. The page IS the message." Overlapping narrative
 *   modes fight each other and the compositor. Making the container single and
 *   the mode exhaustive keeps every route to one clear posture.
 * @done Each mode renders its single distinct layout; a nested StoryPage yields
 *   no second layout (marker instead); the mode ADT is matched exhaustively.
 */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StoryMode, layoutName } from "@kernel/story/mode";
import { StoryPage } from "@app/components/story/StoryPage";
import { NotFoundPage } from "@app/pages/NotFoundPage";

const count = (haystack: string, needle: RegExp) => haystack.match(needle)?.length ?? 0;

describe("story mode", () => {
  it("each mode renders its single distinct layout", () => {
    for (const mode of [StoryMode.statement, StoryMode.scroll, StoryMode.gallery]) {
      const html = renderToStaticMarkup(h(StoryPage, { mode }, "content"));
      expect(html).toContain(`data-story-mode="${mode.kind}"`);
      expect(html).toContain(`data-layout="${layoutName(mode)}"`);
      expect(count(html, /data-story-mode=/g)).toBe(1);
    }
  });

  it("layout names are distinct per mode (exhaustive mapping)", () => {
    const names = new Set(
      [StoryMode.statement, StoryMode.scroll, StoryMode.gallery].map(layoutName),
    );
    expect(names.size).toBe(3);
  });

  it("nesting a second StoryPage renders no second layout", () => {
    const html = renderToStaticMarkup(
      h(
        StoryPage,
        { mode: StoryMode.gallery },
        h(StoryPage, { mode: StoryMode.statement }, "inner"),
      ),
    );
    expect(count(html, /data-story-mode=/g)).toBe(1);
    expect(html).toContain('data-story-mode="gallery"');
    expect(html).toContain("data-story-nested");
    expect(html).not.toContain('data-story-mode="statement"');
  });

  it("the 404 page is a statement", () => {
    const html = renderToStaticMarkup(h(NotFoundPage));
    expect(html).toContain('data-story-mode="statement"');
    expect(html).toContain("<h1>");
  });
});
