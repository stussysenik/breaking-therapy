/**
 * @concept Page-to-page storytelling via the cross-document View Transitions
 *   API, expressed in pure CSS — plus a reduced-motion kill-switch that turns
 *   the whole system off.
 * @why "The fastest animation library is the browser." Native view transitions
 *   give shared-element continuity (title, artwork) for zero JS and degrade to
 *   instant navigation where unsupported. Reduced-motion must disable them in
 *   this system specifically — one global assumption is not enough.
 * @done The stylesheet declares @view-transition, names title + artwork, opts
 *   canvases out with none, and a prefers-reduced-motion block disables the
 *   transitions and decorative animation.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  fileURLToPath(new URL("../../src/app/styles/view-transitions.css", import.meta.url)),
  "utf8",
);

describe("view transitions", () => {
  it("declares the cross-document @view-transition at-rule", () => {
    expect(css).toMatch(/@view-transition\s*\{[^}]*navigation:\s*auto/);
  });

  it("assigns stable view-transition-name to title and artwork", () => {
    expect(css).toMatch(/view-transition-name:\s*story-title/);
    expect(css).toMatch(/view-transition-name:\s*story-artwork/);
  });

  it("opts canvases out with view-transition-name: none", () => {
    expect(css).toMatch(/canvas[\s\S]*?view-transition-name:\s*none/);
  });

  it("animates only compositor properties in the transition keyframes", () => {
    const keyframeBlocks = css.match(/@keyframes\s+vt-\w+\s*\{[\s\S]*?\}\s*\}/g) ?? [];
    expect(keyframeBlocks.length).toBeGreaterThanOrEqual(1);
    const props = keyframeBlocks.join("\n").match(/^\s*([a-z-]+)\s*:/gm) ?? [];
    for (const p of props) {
      const name = p.replace(/[:\s]/g, "");
      expect(
        ["opacity", "filter", "transform"].includes(name),
        `keyframe animates ${name}`,
      ).toBe(true);
    }
  });

  it("has a reduced-motion block disabling transitions and animation", () => {
    const block = css.match(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/,
    )?.[0];
    expect(block, "no reduced-motion block").toBeTruthy();
    expect(block!).toMatch(/animation:\s*none|animation-duration/);
    expect(block!).toMatch(/transition-duration/);
  });
});
