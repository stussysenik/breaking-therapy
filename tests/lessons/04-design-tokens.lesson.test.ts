/**
 * @concept The aesthetic is a token vocabulary, not vibes. Palette, hairline,
 *   powers-of-two spacing, a fluid display scale, and motion durations/easings
 *   are named values seeded from docs/design-philosophy.json.
 * @why "The vibe is auditable, not vibes." If a paper color drifts to #fff, a
 *   duration stops matching the studied system, or body text drops below WCAG
 *   AA, the whole product stops feeling like one hand made it. Tokens make the
 *   design language enforceable.
 * @done Tokens export palette/hairline/spacing/display/motion; paper is light
 *   and ink is dark; body ink on paper >= 4.5:1; every duration and easing token
 *   equals the value in the philosophy doc; tokens.stylex.ts wires them up.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { palette, hairline, space, type, durations, easings } from "@design/tokens";
import { contrastRatio, parseOklch } from "./_color";

const philosophy = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../docs/design-philosophy.json", import.meta.url)), "utf8"),
) as { motion: { durations: Record<string, string>; easings: Record<string, string> } };

describe("design tokens — existence", () => {
  it("exports palette, hairline, spacing steps, display scale, motion", () => {
    expect(palette.paper).toBeTruthy();
    expect(palette.ink).toBeTruthy();
    expect(hairline.width).toBe("1px");
    // powers-of-two spacing: at least 6 steps
    expect(Object.keys(space).length).toBeGreaterThanOrEqual(6);
    // fluid 5-step display scale, all clamp()
    const steps = Object.values(type.display);
    expect(steps).toHaveLength(5);
    for (const s of steps) expect(s.startsWith("clamp(")).toBe(true);
    // tracked-uppercase label tracking exists
    expect(type.tracking.label).toBeTruthy();
  });
});

describe("design tokens — color posture", () => {
  it("paper is light and ink is dark", () => {
    expect(parseOklch(palette.paper).L).toBeGreaterThan(0.8);
    expect(parseOklch(palette.ink).L).toBeLessThan(0.3);
  });

  it("paper is not pure white (warm near-neutral)", () => {
    expect(palette.paper).not.toMatch(/#fff|#ffffff|white/i);
    expect(parseOklch(palette.paper).L).toBeLessThan(1);
  });

  it("body ink on paper meets WCAG AA (>= 4.5:1)", () => {
    expect(contrastRatio(palette.ink, palette.paper)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("design tokens — motion matches the philosophy doc", () => {
  /** The doc stores "220ms — most UI feedback…"; take the leading value. */
  const leadMs = (v: string) => v.match(/^\s*(\d+ms)/)?.[1];
  const leadBezier = (v: string) => v.match(/^\s*(cubic-bezier\([^)]*\))/)?.[1];

  it("every duration token equals the doc value", () => {
    for (const key of ["instant", "fast", "normal", "slow", "slower"] as const) {
      expect(durations[key], `duration ${key}`).toBe(leadMs(philosophy.motion.durations[key]!));
    }
  });

  it("every easing token equals the doc value", () => {
    for (const key of ["out", "inOut", "sheet"] as const) {
      // normalize whitespace inside the bezier for a robust compare
      const norm = (s: string) => s.replace(/\s+/g, "");
      expect(norm(easings[key]), `easing ${key}`).toBe(
        norm(leadBezier(philosophy.motion.easings[key]!) ?? ""),
      );
    }
  });
});

describe("design tokens — stylex binding wires the raw values", () => {
  const stylexSrc = readFileSync(
    fileURLToPath(new URL("../../src/design/tokens.stylex.ts", import.meta.url)),
    "utf8",
  );
  it("tokens.stylex.ts imports from ./tokens and calls defineVars", () => {
    expect(stylexSrc).toMatch(/from\s+["']\.\/tokens["']/);
    expect(stylexSrc).toMatch(/stylex\.defineVars/);
  });
});
