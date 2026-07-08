// Definition -> SVG string. Pure and byte-deterministic. Every design emits the
// SAME command structure (K closed loops of S cubic segments); only coordinates
// vary. That fixed structure is what lets Motion morph the `d` attribute between
// any two designs natively — no flubber, the signature move.
import type { DesignDef } from "./definition";
import { mulberry32 } from "./prng";

const W = 1200;
const H = 1600;
const CX = W / 2;
const CY = H / 2;
const K = 5; // loops — constant across every design
const S = 24; // cubic segments per loop — constant across every design
const R_MIN = 180;
const R_MAX = 560;

// warm hex fallbacks (used by standalone/print rendering); inline in the browser
// the CSS custom properties from tokens.css win.
const INK = "var(--ink, #1a1712)";
const PAPER = "var(--paper, #fbfaf6)";

const f = (n: number): string => n.toFixed(2);

interface Pt {
  readonly x: number;
  readonly y: number;
}

function loopPoints(def: DesignDef, i: number, rng: () => number): Pt[] {
  const { density, winding, distortion } = def.topology;
  const r0 = R_MIN + ((R_MAX - R_MIN) * i) / (K - 1);
  const twist = winding * Math.PI * (i / K);
  const pts: Pt[] = [];
  for (let j = 0; j < S; j++) {
    const t = (2 * Math.PI * j) / S;
    const wobble = 1 + 0.15 * Math.sin(density * t + i);
    const noise = distortion * r0 * (rng() - 0.5) * 0.5;
    const r = r0 * wobble + noise;
    pts.push({ x: CX + r * Math.cos(t + twist), y: CY + r * Math.sin(t + twist) });
  }
  return pts;
}

/** Closed Catmull-Rom -> cubic Bézier path: M + S cubic segments + Z. */
function pathData(pts: Pt[]): string {
  const n = pts.length;
  // index is always in-range (modulo n); the fallback satisfies
  // noUncheckedIndexedAccess without a banned non-null assertion.
  const at = (k: number): Pt => pts[((k % n) + n) % n] ?? { x: CX, y: CY };
  let d = `M${f(at(0).x)} ${f(at(0).y)}`;
  for (let j = 0; j < n; j++) {
    const p0 = at(j - 1);
    const p1 = at(j);
    const p2 = at(j + 1);
    const p3 = at(j + 2);
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(p2.x)} ${f(p2.y)}`;
  }
  return `${d}Z`;
}

/** Escape text for safe inclusion in SVG title/desc. */
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function generate(def: DesignDef): string {
  const rng = mulberry32(def.seed);
  const loops: string[] = [];
  for (let i = 0; i < K; i++) {
    const sw = (1.5 + i * 0.75).toFixed(2);
    const op = (1 - i * 0.14).toFixed(2);
    loops.push(
      `<path d="${pathData(loopPoints(def, i, rng))}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-opacity="${op}" stroke-linejoin="round"/>`,
    );
  }
  const desc = `topology study — density ${def.topology.density}, winding ${def.topology.winding}, distortion ${def.topology.distortion}, seed ${def.seed as number}`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ` +
    `role="img" aria-labelledby="bt-title bt-desc" preserveAspectRatio="xMidYMid meet">` +
    `<title id="bt-title">${esc(def.statement)}</title>` +
    `<desc id="bt-desc">${esc(desc)}</desc>` +
    `<rect width="${W}" height="${H}" fill="${PAPER}"/>` +
    `<g fill="none">${loops.join("")}</g>` +
    `</svg>`
  );
}

export const designCanvas = { W, H, loops: K, segments: S } as const;
