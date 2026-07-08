/**
 * @concept Motion never leaves the compositor, and the library surface stays
 *   tiny. Only transform/opacity/filter/clip-path may animate; durations and
 *   easings must reference tokens; the only permitted UI/animation libraries
 *   are @base-ui-components/react and motion.
 * @why 60fps or nothing (Kowalski). Animating layout properties or reaching for
 *   GSAP/Lenis/framer-motion drops frames and bloats the bundle past the
 *   ~100kB shell budget. A static scan makes the compositor constraint and the
 *   library allowlist impossible to violate silently.
 * @done No animated property outside the allowlist; no raw ms/cubic-bezier
 *   literals outside tokens.ts; no banned library in deps or imports; full-bundle
 *   motion component imports confined to src/app/components/motion/.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { collect, SRC, srcFiles, stripCommentsAndStrings } from "./_support";

const ALLOWED_ANIM = new Set([
  "transform",
  "opacity",
  "filter",
  "clip-path",
  "translate",
  "scale",
  "rotate",
]);

const tsx = srcFiles();
const css = collect(SRC, [".css"]);
const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../package.json", import.meta.url)), "utf8"),
) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };

describe("gpu-motion — only compositor properties animate", () => {
  it("css transition-property / transition shorthand stay on the allowlist", () => {
    for (const f of css) {
      const props = [...f.text.matchAll(/transition(?:-property)?\s*:\s*([^;]+);/g)];
      for (const [, decl] of props) {
        for (const raw of decl!.split(",")) {
          const prop = raw!.trim().split(/\s+/)[0]!;
          if (prop === "none" || prop === "") continue;
          expect(ALLOWED_ANIM.has(prop), `${f.path} animates ${prop}`).toBe(true);
        }
      }
    }
  });

  it("stylex transitionProperty values stay on the allowlist", () => {
    for (const f of tsx) {
      const m = [...f.text.matchAll(/transitionProperty\s*:\s*["']([^"']+)["']/g)];
      for (const [, decl] of m) {
        for (const raw of decl!.split(",")) {
          const prop = raw!.trim();
          expect(ALLOWED_ANIM.has(prop), `${f.path} animates ${prop}`).toBe(true);
        }
      }
    }
  });
});

describe("gpu-motion — durations/easings reference tokens", () => {
  // The token source (TS + its CSS mirror) is where raw values are allowed to
  // live; everything else must reference them.
  const TOKEN_SOURCES = new Set(["src/design/tokens.ts", "src/design/tokens.css"]);

  it("no raw ms or cubic-bezier literals outside the token source", () => {
    for (const f of [...tsx, ...css]) {
      if (TOKEN_SOURCES.has(f.path)) continue;
      const code = stripCommentsAndStrings(f.text);
      // ban integer ms durations; the fractional reduced-motion sentinel
      // (0.01ms) is a platform idiom, not a design duration.
      expect(/(?<![\d.])\d+ms\b/.test(code), `${f.path} hardcodes a duration (use a token)`).toBe(
        false,
      );
      expect(/cubic-bezier\(/.test(code), `${f.path} hardcodes an easing (use a token)`).toBe(
        false,
      );
    }
  });
});

describe("gpu-motion — library allowlist", () => {
  const BANNED = [
    "styled-components",
    "@emotion/react",
    "@emotion/styled",
    "tailwindcss",
    "unocss",
    "tachyons",
    "sass",
    "node-sass",
    "fp-ts",
    "effect",
    "gsap",
    "lenis",
    "locomotive-scroll",
    "framer-motion",
    "framer-motion-3d",
  ];

  it("no banned library appears in package.json", () => {
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const b of BANNED) expect(deps[b], `${b} is a dependency`).toBeUndefined();
  });

  it("no banned library is imported in src/", () => {
    for (const f of tsx) {
      for (const b of BANNED) {
        const re = new RegExp(`from\\s+["']${b.replace(/[/\\^$*+?.()|[\]{}]/g, "\\$&")}["']`);
        expect(re.test(f.text), `${f.path} imports banned ${b}`).toBe(false);
      }
    }
  });

  it("full-bundle motion component imports are confined to the motion leaf", () => {
    for (const f of tsx) {
      const importsFullMotion =
        /import\s*\{[^}]*\bmotion\b[^}]*\}\s*from\s*["']motion\/react["']/.test(f.text) ||
        /from\s*["']framer-motion["']/.test(f.text);
      if (importsFullMotion) {
        expect(
          f.path.startsWith("src/app/components/motion/"),
          `${f.path} imports full-bundle motion outside the leaf`,
        ).toBe(true);
      }
    }
  });
});
