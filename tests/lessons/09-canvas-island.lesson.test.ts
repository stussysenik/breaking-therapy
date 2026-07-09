/**
 * @concept One persistent, demand-driven R3F canvas for the whole app, mounted
 *   only through `lazy()` over a server-rendered poster slot. The heavy WebGL
 *   module (`three` + drei + the `<Canvas>`) never sits on the render path: the
 *   poster is complete HTML on its own, and the scene is fetched only when the
 *   island decides to mount.
 * @why Multiple `<Canvas>` elements each burn a WebGL context (browsers cap them)
 *   and share nothing. `frameloop="demand"` + `antialias:false` + a capped DPR is
 *   the difference between 60fps and a melted phone. Keeping the canvas module
 *   behind `lazy()` keeps `three` (~150kB) off the LCP path and out of every test
 *   that only renders the poster.
 * @done Exactly one `<Canvas frameloop="demand">` in src/, configured for the
 *   compositor; its module is reached only through `lazy(() => import(...))`;
 *   framer-motion is absent from the webgl layer; the poster renders as complete
 *   HTML with no `<canvas>` and hidden from the a11y tree.
 */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { srcFiles, stripComments } from "./_support";
import { SceneCanvas } from "@app/components/webgl/SceneCanvas";

const files = srcFiles();
// Comment-stripped (strings kept) so a `<Canvas>` mentioned in a doc comment
// doesn't count, but `frameloop="demand"` and friends still do.
const withCanvas = files.filter((f) => /<Canvas[\s>]/.test(stripComments(f.text)));

describe("canvas island — exactly one demand-driven Canvas", () => {
  it("there is exactly one <Canvas in src/", () => {
    expect(withCanvas.length, `<Canvas in: ${withCanvas.map((f) => f.path).join(", ") || "none"}`).toBe(
      1,
    );
  });

  it("the Canvas is demand-driven and configured for the compositor", () => {
    const t = withCanvas[0]?.text ?? "";
    expect(/frameloop\s*=\s*["']demand["']/.test(t), "not frameloop=demand").toBe(true);
    expect(/antialias:\s*false/.test(t), "antialias not disabled").toBe(true);
    expect(/performance=\{\{[^}]*min:\s*0\.5/.test(t), "no performance.min floor").toBe(true);
    expect(/<AdaptiveDpr\b/.test(t), "no <AdaptiveDpr>").toBe(true);
    expect(/<PerformanceMonitor\b/.test(t), "no <PerformanceMonitor>").toBe(true);
    expect(/<Preload\b/.test(t), "no <Preload>").toBe(true);
  });
});

describe("canvas island — reached only through lazy(), off the render path", () => {
  it("the Canvas-bearing module is imported only via a lazy dynamic import", () => {
    const canvasPath = withCanvas[0]?.path ?? "";
    const base = canvasPath.split("/").pop()?.replace(/\.tsx?$/, "") ?? "__none__";
    let lazyMounts = 0;
    for (const f of files) {
      if (f.path === canvasPath) continue;
      const staticFrom = new RegExp(`\\bfrom\\s*["'][^"']*\\/${base}["']`);
      expect(staticFrom.test(f.text), `${f.path} statically imports the canvas module ${base}`).toBe(
        false,
      );
      if (new RegExp(`lazy\\(\\s*\\(\\)\\s*=>\\s*import\\(\\s*["'][^"']*\\/${base}["']`).test(f.text)) {
        lazyMounts++;
      }
    }
    expect(lazyMounts, `nothing lazy-mounts ${base}`).toBeGreaterThanOrEqual(1);
  });

  it("framer-motion never appears in the webgl layer", () => {
    for (const f of files.filter((x) => x.path.startsWith("src/app/components/webgl/"))) {
      expect(/framer-motion/.test(f.text), `${f.path} references framer-motion`).toBe(false);
    }
  });

  it("the poster slot renders as complete HTML with no canvas, hidden from a11y", () => {
    const html = renderToStaticMarkup(
      h(SceneCanvas, {
        text: "BREAKING THERAPY",
        poster: h("span", { "data-poster": "true" }, "poster"),
      }),
    );
    expect(html).toContain("data-poster");
    expect(html.toLowerCase()).not.toContain("<canvas");
    expect(html).toContain("aria-hidden");
  });
});
