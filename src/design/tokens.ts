// Design tokens — the single source of VALUES, seeded from
// docs/design-philosophy.json. Pure data (no StyleX, no deps) so it can be
// audited by a lesson without a build step. tokens.stylex.ts turns these into
// CSS custom properties for components.

/** Paper, not white; near-black ink in a 4-stop lightness ramp; one sacred
 *  accent (link-hover + focus only). Warm near-neutrals (low chroma, hue 80). */
export const palette = {
  paper: "oklch(98.5% 0.002 80)",
  ink: "oklch(14.5% 0.01 80)", // body copy — darkest stop
  ink2: "oklch(40% 0.01 80)",
  ink3: "oklch(52.5% 0.01 80)",
  ink4: "oklch(68% 0.01 80)", // faintest metadata
  accent: "oklch(55% 0.22 25)", // sacred red, reserved for hover/focus
} as const;

/** 1px hairline rules are the only ornament; half-hairline via color-mix. */
export const hairline = {
  width: "1px",
  color: "color-mix(in srgb, currentColor, transparent 88%)",
  half: "color-mix(in srgb, currentColor, transparent 94%)",
} as const;

/** Powers-of-two rhythm: tight gutters horizontally, huge air vertically. */
export const space = {
  none: "0",
  xs: "0.25rem", // 4px
  sm: "0.5rem", // 8px
  md: "1rem", // 16px
  lg: "2rem", // 32px
  xl: "4rem", // 64px
  xxl: "8rem", // 128px — section air
  xxxl: "12rem", // 192px
} as const;

/** Fluid 5-step display scale; hierarchy is size, not weight — larger is lighter. */
export const type = {
  display: {
    d1: "clamp(4rem, 3rem + 5vw, 10rem)",
    d2: "clamp(3rem, 2.4rem + 3vw, 6rem)",
    d3: "clamp(2.25rem, 1.9rem + 1.8vw, 4rem)",
    d4: "clamp(1.75rem, 1.55rem + 1vw, 2.75rem)",
    d5: "clamp(1.375rem, 1.28rem + 0.5vw, 1.875rem)",
  },
  weight: { d1: "350", d2: "375", d3: "400", body: "400" },
  leading: { display: "1.05", heading: "1.2", body: "1.55" },
  tracking: { tight: "-0.03em", label: "0.12em" },
} as const;

/** Small tracked-uppercase metadata label (the mono "engineer" voice). */
export const label = {
  textTransform: "uppercase",
  letterSpacing: type.tracking.label,
  fontVariantNumeric: "tabular-nums",
} as const;

/** Five durations; nothing exceeds 800ms except ambient loops. */
export const durations = {
  instant: "50ms",
  fast: "120ms",
  normal: "220ms",
  slow: "400ms",
  slower: "600ms",
} as const;

/** Three named easings; ease-in on UI is banned. */
export const easings = {
  out: "cubic-bezier(0.16, 1, 0.3, 1)",
  inOut: "cubic-bezier(0.59, 0.01, 0.28, 1)",
  sheet: "cubic-bezier(0.32, 0.72, 0, 1)",
} as const;

export const tokens = {
  palette,
  hairline,
  space,
  type,
  label,
  durations,
  easings,
} as const;
