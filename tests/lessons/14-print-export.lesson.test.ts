/**
 * @concept Turning committed design data into what a printer and a human each need:
 *   for every manifest, `npm run design` emits `designs/out/<handle>.svg` (byte-identical
 *   to the generator) and `designs/out/<handle>.png` (a transparent ink separation at
 *   Printful print-area DPI); `--all` also composes `contact-sheet.png`, a labeled 3×4
 *   grid of all 12 for human sign-off.
 * @why Print files must be reproducible from data, not hand-exported. Pinning the PNG to
 *   `printArea` guarantees ≥300 DPI at real garment inches; asserting the SVG is byte-
 *   identical to `generate()` proves the export never diverges from the on-screen design;
 *   the contact sheet's grid geometry is fixed so a reviewer sees every design at once.
 * @done Running the exporter yields 12 `.svg`/`.png` pairs — each PNG exactly
 *   `printArea.width`×`printArea.height`, each SVG equal to `generate(def)` — plus one
 *   `contact-sheet.png` whose dimensions are exactly the 3×4 grid of `contactSheet`.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { DesignDef, generate, printArea, contactSheet, type RawDesign } from "@kernel/design";
import { exportAll } from "../../scripts/design";
import { ROOT } from "./_support";

const DESIGNS = join(ROOT, "designs");
const OUT = join(DESIGNS, "out");

const manifestFiles = readdirSync(DESIGNS)
  .filter((n) => n.endsWith(".json"))
  .sort();

const load = (file: string): RawDesign & { handle: string } =>
  JSON.parse(readFileSync(join(DESIGNS, file), "utf8")) as RawDesign & { handle: string };

/** PNG header is enough: 8-byte signature then IHDR width/height as big-endian u32. */
const pngHeader = (path: string): { readonly ok: boolean; readonly width: number; readonly height: number } => {
  const b = readFileSync(path);
  return { ok: b.readUInt32BE(0) === 0x89504e47, width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
};

// Rasterizing 12 print-DPI PNGs + a contact sheet is the whole point — give it room.
beforeAll(() => exportAll(), 120_000);

describe("print export — Printful print area is ≥300 DPI at real garment inches", () => {
  it("resolves inches × DPI to the pixel dimensions", () => {
    expect(printArea.dpi).toBeGreaterThanOrEqual(300);
    expect(printArea.width).toBe(printArea.widthIn * printArea.dpi);
    expect(printArea.height).toBe(printArea.heightIn * printArea.dpi);
  });
});

describe("print export — every design emits an SVG + a print-DPI PNG", () => {
  for (const file of manifestFiles) {
    const handle = file.replace(/\.json$/, "");

    it(`${handle}: PNG dimensions match the print-area config`, () => {
      const png = pngHeader(join(OUT, `${handle}.png`));
      expect(png.ok, "not a PNG").toBe(true);
      expect(png.width).toBe(printArea.width);
      expect(png.height).toBe(printArea.height);
    });

    it(`${handle}: exported SVG is byte-identical to generator output`, () => {
      const def = DesignDef.make(load(file));
      expect(def.kind, `invalid manifest ${file}`).toBe("ok");
      if (def.kind === "err") return;
      expect(readFileSync(join(OUT, `${handle}.svg`), "utf8")).toBe(generate(def.value));
    });
  }

  it("--all yields exactly 12 SVG + 12 PNG design exports", () => {
    const svgs = readdirSync(OUT).filter((n) => n.endsWith(".svg"));
    const pngs = readdirSync(OUT).filter((n) => n.endsWith(".png") && n !== "contact-sheet.png");
    expect(svgs.length).toBe(12);
    expect(pngs.length).toBe(12);
  });
});

describe("print export — contact sheet is a labeled 3×4 grid for sign-off", () => {
  it("the grid holds all 12 designs", () => {
    expect(contactSheet.cols * contactSheet.rows).toBe(12);
  });

  it("contact-sheet.png dimensions fit the 3×4 grid geometry", () => {
    const png = pngHeader(join(OUT, "contact-sheet.png"));
    expect(png.ok, "not a PNG").toBe(true);
    const expectedWidth = contactSheet.cols * contactSheet.cellW + (contactSheet.cols + 1) * contactSheet.pad;
    const expectedHeight = contactSheet.rows * (contactSheet.cellH + contactSheet.labelH) + (contactSheet.rows + 1) * contactSheet.pad;
    expect(png.width).toBe(expectedWidth);
    expect(png.height).toBe(expectedHeight);
    expect(png.width).toBe(contactSheet.width);
    expect(png.height).toBe(contactSheet.height);
  });
});
