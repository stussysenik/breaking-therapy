// StyleX var bindings — the styling entry point components import. Values come
// from tokens.ts (the auditable source of truth). NOTE: stylex.defineVars is a
// compile-time API resolved by the StyleX Vite plugin; it is never executed at
// runtime, so lessons audit tokens.ts, not this file, for values.
import * as stylex from "@stylexjs/stylex";
import {
  palette,
  hairline,
  space,
  type,
  durations,
  easings,
} from "./tokens";

export const color = stylex.defineVars({
  paper: palette.paper,
  ink: palette.ink,
  ink2: palette.ink2,
  ink3: palette.ink3,
  ink4: palette.ink4,
  accent: palette.accent,
  hairline: hairline.color,
  hairlineHalf: hairline.half,
});

export const rule = stylex.defineVars({
  hairline: hairline.width,
});

export const gap = stylex.defineVars({
  none: space.none,
  xs: space.xs,
  sm: space.sm,
  md: space.md,
  lg: space.lg,
  xl: space.xl,
  xxl: space.xxl,
  xxxl: space.xxxl,
});

export const display = stylex.defineVars({
  d1: type.display.d1,
  d2: type.display.d2,
  d3: type.display.d3,
  d4: type.display.d4,
  d5: type.display.d5,
  leadingDisplay: type.leading.display,
  leadingBody: type.leading.body,
  trackTight: type.tracking.tight,
  trackLabel: type.tracking.label,
});

export const motion = stylex.defineVars({
  instant: durations.instant,
  fast: durations.fast,
  normal: durations.normal,
  slow: durations.slow,
  slower: durations.slower,
  easeOut: easings.out,
  easeInOut: easings.inOut,
  easeSheet: easings.sheet,
});
