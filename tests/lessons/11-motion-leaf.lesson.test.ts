/**
 * @concept One motion module for the whole app. It re-exports the tree-shakeable
 *   `m` primitive under `<LazyMotion strict>` with the DOM feature bundle loaded
 *   via dynamic import, `motion/mini`'s `animate` for micro-interactions, and a
 *   `useMotionInvalidate` bridge that turns MotionValue changes into R3F frame
 *   invalidations. The full-bundle `motion` component lives nowhere else.
 * @why `strict` LazyMotion + `m` keeps the animation runtime out of the ~100kB
 *   shell until something actually animates, and forbids the accidental
 *   full-bundle `motion.*` import that would drag it back in. Reading MotionValues
 *   with `.get()` inside `useFrame` (never `setState`) keeps the demand-driven
 *   canvas on the compositor — a React re-render per frame would defeat the whole
 *   frameloop="demand" design.
 * @done LazyMotion is `strict`; `domAnimation` arrives via `import("motion/react")`;
 *   the bridge wires `.on("change", invalidate)`; no state setter runs inside a
 *   `useFrame` callback anywhere in src/; full-bundle `motion` imports are confined
 *   to the motion leaf.
 */
import { describe, expect, it } from "vitest";
import { srcFiles, stripComments, stripCommentsAndStrings, type SourceFile } from "./_support";

const LEAF = "src/app/components/motion/index.tsx";
const files = srcFiles();
const leaf = files.find((f) => f.path === LEAF);
// Comment-stripped (strings kept) so prose like "not domMax" in a doc comment is
// not mistaken for a real import, while string literals stay visible.
const leafCode = stripComments(leaf?.text ?? "");

describe("motion leaf — the single sanctioned animation module", () => {
  it("exists at the sanctioned path", () => {
    expect(leaf, `${LEAF} is missing`).toBeDefined();
  });

  it("configures LazyMotion strict", () => {
    expect(/<LazyMotion\b[^>]*\bstrict\b/.test(leafCode)).toBe(true);
  });

  it("loads the DOM feature bundle via dynamic import (domAnimation, not domMax)", () => {
    expect(
      /import\(\s*["']motion\/react["']\s*\)/.test(leafCode),
      "no dynamic import of motion/react",
    ).toBe(true);
    expect(/\bdomAnimation\b/.test(leafCode), "domAnimation bundle not referenced").toBe(true);
    expect(/\bdomMax\b/.test(leafCode), "domMax pulls the full gesture bundle — use domAnimation").toBe(
      false,
    );
  });

  it("exposes the invalidate bridge wiring MotionValue change -> invalidate", () => {
    expect(/export\s+function\s+useMotionInvalidate\b/.test(leafCode)).toBe(true);
    expect(
      /\.on\(\s*["']change["']\s*,\s*invalidate\s*\)/.test(leafCode),
      "bridge does not subscribe change -> invalidate",
    ).toBe(true);
  });
});

// A React state setter fired inside useFrame re-renders every frame and kills the
// demand-driven loop. THREE's own mutators (`vec.set(...)`, `.setScalar`) are dotted
// and therefore allowed; only bare `setFoo(` destructured-state setters are banned.
const stateSetterInUseFrame = (f: SourceFile): boolean => {
  const code = stripCommentsAndStrings(f.text);
  let idx = code.indexOf("useFrame");
  while (idx !== -1) {
    const open = code.indexOf("(", idx);
    let depth = 0;
    let end = open;
    for (let i = open; i < code.length; i++) {
      if (code[i] === "(") depth++;
      else if (code[i] === ")") {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    const body = code.slice(open, end + 1);
    if (/(?<![.\w])set[A-Z]\w*\s*\(/.test(body)) return true;
    idx = code.indexOf("useFrame", end + 1);
  }
  return false;
};

// The tree-shakeable `m` is fine everywhere; the full-bundle `motion` component
// (or anything from framer-motion) may only live in the leaf.
const importsFullMotion = (f: SourceFile): boolean =>
  /import\s*\{[^}]*\bmotion\b[^}]*\}\s*from\s*["']motion\/(?:react|mini)["']/.test(f.text) ||
  /from\s*["']framer-motion["']/.test(f.text);

describe("motion leaf — frameloop and bundle discipline across src/", () => {
  it("no React state setter is called inside any useFrame callback", () => {
    for (const f of files) {
      expect(stateSetterInUseFrame(f), `${f.path} calls a state setter inside useFrame`).toBe(false);
    }
  });

  it("full-bundle motion imports live only in the motion leaf", () => {
    for (const f of files) {
      if (importsFullMotion(f)) {
        expect(
          f.path.startsWith("src/app/components/motion/"),
          `${f.path} imports full-bundle motion outside the leaf`,
        ).toBe(true);
      }
    }
  });
});
