// Print export + visual preview for the launch drop. Reads the committed manifests
// (the same source of truth as `npm run drop`) and, for every design, writes:
//   designs/out/<handle>.svg  — byte-identical to generate(): the on-screen design
//   designs/out/<handle>.png  — transparent ink-only separation at Printful print DPI
// `npm run design -- --all` additionally composes designs/out/contact-sheet.png: a
// labeled 3×4 grid of every design for human sign-off before a drop ships. Run via tsx
// (`npm run design`) so the kernel's typed generator is imported directly — the export
// is never a second, drifting implementation of the art.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import {
  DesignDef,
  generate,
  forPrint,
  composeContactSheet,
  printArea,
  contactSheet,
  type RawDesign,
  type ContactCell,
} from "@kernel/design";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DESIGNS = join(ROOT, "designs");
const OUT = join(DESIGNS, "out");

function fail(msg: string): never {
  console.error(`design: ${msg}`);
  process.exit(1);
}

function loadDef(handle: string): DesignDef {
  const path = join(DESIGNS, `${handle}.json`);
  let raw: RawDesign;
  try {
    raw = JSON.parse(readFileSync(path, "utf8")) as RawDesign;
  } catch {
    return fail(`no manifest for handle "${handle}" (${path})`);
  }
  const def = DesignDef.make(raw);
  if (def.kind === "err") return fail(`invalid manifest "${handle}": ${def.error.reason}`);
  return def.value;
}

/** Rasterize an SVG to PNG at an exact pixel width; height follows the viewBox aspect. */
function rasterize(svg: string, width: number): Buffer {
  return new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();
}

/** Write <handle>.svg (faithful) + <handle>.png (transparent print separation). */
function exportDesign(handle: string): DesignDef {
  const def = loadDef(handle);
  const svg = generate(def);
  writeFileSync(join(OUT, `${handle}.svg`), svg, "utf8");
  writeFileSync(join(OUT, `${handle}.png`), rasterize(forPrint(svg), printArea.width));
  return def;
}

const allHandles = (): string[] =>
  readdirSync(DESIGNS)
    .filter((n) => n.endsWith(".json"))
    .map((n) => n.replace(/\.json$/, ""))
    .sort();

/** Export a single design by handle. */
export function exportOne(handle: string): void {
  mkdirSync(OUT, { recursive: true });
  exportDesign(handle);
  console.log(`design: wrote designs/out/${handle}.svg + ${handle}.png`);
}

/** Export all 12 designs + the contact sheet for sign-off. */
export function exportAll(): void {
  mkdirSync(OUT, { recursive: true });
  const cells: ContactCell[] = allHandles().map((handle) => {
    const def = exportDesign(handle);
    return { def, label: def.statement };
  });
  writeFileSync(join(OUT, "contact-sheet.png"), rasterize(composeContactSheet(cells), contactSheet.width));
  console.log(`design: wrote ${cells.length} SVG+PNG pairs + contact-sheet.png to designs/out/`);
}

// CLI only when run as the entrypoint (`tsx scripts/design.ts …`), never on import.
const entry = process.argv[1];
if (entry !== undefined && resolve(entry) === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2];
  if (arg === undefined) fail("usage: npm run design -- <handle> | --all");
  else if (arg === "--all") exportAll();
  else exportOne(arg);
}
