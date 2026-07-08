// A design is data: a statement, a seed, and topology parameters. The smart
// constructor is the only way to build one — invalid input becomes a typed
// error, never a thrown exception.
import { type Result, ok, err } from "../core/result";
import { Seed, type Handle } from "../core/brand";

export interface Topology {
  readonly density: number; // coil frequency, 3..12
  readonly winding: number; // per-loop twist, 0..2
  readonly distortion: number; // seeded radial noise amplitude, 0..1
}

export interface DesignDef {
  readonly statement: string;
  readonly seed: Seed;
  readonly topology: Topology;
}

export type DesignError = { readonly kind: "invalid-design"; readonly reason: string };
const bad = (reason: string): DesignError => ({ kind: "invalid-design", reason });

const inRange = (n: number, lo: number, hi: number): boolean =>
  Number.isFinite(n) && n >= lo && n <= hi;

/** Raw manifest shape as loaded from JSON, before validation. */
export interface RawDesign {
  readonly handle?: string;
  readonly statement: string;
  readonly seed: number;
  readonly topology: { readonly density: number; readonly winding: number; readonly distortion: number };
}

export const DesignDef = {
  make(raw: RawDesign): Result<DesignError, DesignDef> {
    if (!raw.statement || raw.statement.trim().length === 0)
      return err(bad("statement is empty"));
    const seed = Seed.make(raw.seed);
    if (seed.kind === "err") return err(bad(`bad seed: ${raw.seed}`));
    const { density, winding, distortion } = raw.topology;
    if (!inRange(density, 3, 12)) return err(bad(`density out of range: ${density}`));
    if (!inRange(winding, 0, 2)) return err(bad(`winding out of range: ${winding}`));
    if (!inRange(distortion, 0, 1)) return err(bad(`distortion out of range: ${distortion}`));
    return ok({
      statement: raw.statement,
      seed: seed.value,
      topology: { density, winding, distortion },
    });
  },
} as const;

export type { Handle };
