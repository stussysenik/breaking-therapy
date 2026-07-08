// OKLCH -> linear sRGB -> WCAG contrast, for auditing the palette's legibility.
// Ottosson's oklab matrices; WCAG relative luminance is computed from the
// linear-light RGB (before gamma), which is exactly what oklab->linear yields.

export interface Oklch {
  readonly L: number; // 0..1
  readonly C: number;
  readonly h: number; // degrees
}

/** Parse "oklch(98.5% 0.002 80)" (percent or 0..1 lightness). */
export function parseOklch(s: string): Oklch {
  const m = s.match(/oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/i);
  if (!m) throw new Error(`not an oklch color: ${s}`);
  const L = m[2] === "%" ? Number(m[1]) / 100 : Number(m[1]);
  return { L, C: Number(m[3]), h: Number(m[4]) };
}

/** Linear-light sRGB triple (each 0..1, clamped). */
function toLinearRgb({ L, C, h }: Oklch): [number, number, number] {
  const hr = (h * Math.PI) / 180;
  const a = C * Math.cos(hr);
  const b = C * Math.sin(hr);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** WCAG 2.1 relative luminance. */
export function luminance(color: string): number {
  const [r, g, b] = toLinearRgb(parseOklch(color));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colors (>= 4.5 is AA body text). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
