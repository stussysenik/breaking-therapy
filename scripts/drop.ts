// Authoring script for the launch drop. One table -> 12 manifests + 12 reference
// SVGs. Run with `npm run drop`. Every design is validated through the same smart
// constructors the runtime uses, so a bad seed/topology/handle fails here at
// author time rather than reaching a shopper. Output is byte-deterministic: the
// committed .svg files are exactly what `generate()` emits, which is what lesson
// 13 re-derives and compares against.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DesignDef, generate } from "@kernel/design";
import { Handle } from "@kernel/core/brand";

interface DropEntry {
  readonly handle: string;
  readonly statement: string;
  readonly seed: number;
  readonly topology: { readonly density: number; readonly winding: number; readonly distortion: number };
}

// The 12. Placeholder statements in the label voice; distinct seed + topology per
// design so no two coil studies collide. density 3..12, winding 0..2, distortion 0..1.
const DROP: readonly DropEntry[] = [
  { handle: "you-are-not-the-trend", statement: "you are not the trend", seed: 12345, topology: { density: 6, winding: 1, distortion: 0.4 } },
  { handle: "feelings-are-not-facts", statement: "feelings are not facts", seed: 22817, topology: { density: 4, winding: 0.3, distortion: 0.2 } },
  { handle: "name-it-to-tame-it", statement: "name it to tame it", seed: 30411, topology: { density: 8, winding: 1.5, distortion: 0.6 } },
  { handle: "sit-with-it", statement: "sit with it", seed: 41902, topology: { density: 3, winding: 0, distortion: 0.1 } },
  { handle: "rupture-and-repair", statement: "rupture and repair", seed: 55127, topology: { density: 10, winding: 2, distortion: 0.8 } },
  { handle: "the-body-keeps-score", statement: "the body keeps score", seed: 63344, topology: { density: 5, winding: 0.75, distortion: 0.35 } },
  { handle: "regulate-then-relate", statement: "regulate then relate", seed: 71890, topology: { density: 7, winding: 1.2, distortion: 0.5 } },
  { handle: "boundaries-are-love", statement: "boundaries are love", seed: 88231, topology: { density: 9, winding: 0.5, distortion: 0.7 } },
  { handle: "take-up-space", statement: "you are allowed to take up space", seed: 91765, topology: { density: 11, winding: 1.8, distortion: 0.9 } },
  { handle: "hold-the-tension", statement: "hold the tension", seed: 10298, topology: { density: 12, winding: 1, distortion: 0.25 } },
  { handle: "still-your-work", statement: "not your fault, still your work", seed: 34756, topology: { density: 4, winding: 1.6, distortion: 0.55 } },
  { handle: "breaking-not-broken", statement: "breaking, not broken", seed: 47612, topology: { density: 6, winding: 0.2, distortion: 0.45 } },
];

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DESIGNS = join(ROOT, "designs");

function fail(msg: string): never {
  console.error(`drop: ${msg}`);
  process.exit(1);
}

const seen = new Set<string>();
mkdirSync(DESIGNS, { recursive: true });

for (const entry of DROP) {
  const h = Handle.make(entry.handle);
  if (h.kind === "err") fail(`handle "${entry.handle}": ${h.error.reason}`);
  if (seen.has(entry.handle)) fail(`duplicate handle: ${entry.handle}`);
  seen.add(entry.handle);

  const def = DesignDef.make(entry);
  if (def.kind === "err") fail(`design "${entry.handle}": ${def.error.reason}`);

  const manifest = {
    handle: entry.handle,
    statement: entry.statement,
    seed: entry.seed,
    topology: entry.topology,
  };
  // Manifest: pretty JSON + trailing newline (git-friendly source of truth).
  writeFileSync(join(DESIGNS, `${entry.handle}.json`), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  // Reference SVG: exactly what generate() emits — no trailing newline — so the
  // committed asset is byte-identical to a fresh render.
  writeFileSync(join(DESIGNS, `${entry.handle}.svg`), generate(def.value), "utf8");
}

if (DROP.length !== 12) fail(`expected exactly 12 designs, got ${DROP.length}`);
console.log(`drop: wrote ${DROP.length} manifests + reference SVGs to designs/`);
