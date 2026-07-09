// Print + preview export data and the pure SVG transforms behind `npm run design`.
// Data-oriented: dimensions are values and the transforms are pure string -> string,
// so the export script stays a thin I/O shell around a rasterizer and lesson 14 can
// pin the geometry without rendering a pixel.
import { generate } from "./generate";
import type { DesignDef } from "./definition";

// Printful DTG front print area. 12" × 16" at 300 DPI -> 3600 × 4800, a 3:4 ratio that
// matches the generator's 1200 × 1600 viewBox exactly, so raster scaling never distorts.
export const printArea = {
  widthIn: 12,
  heightIn: 16,
  dpi: 300,
  width: 12 * 300, // 3600
  height: 16 * 300, // 4800
} as const;

// Contact sheet: a labeled 3×4 grid of all 12 designs for human sign-off. Cells are
// 3:4 (600 × 800) so each design scales without distortion; a caption band under each
// cell carries the statement.
const COLS = 3;
const ROWS = 4;
const CELL_W = 600;
const CELL_H = 800;
const LABEL_H = 72;
const PAD = 32;

export const contactSheet = {
  cols: COLS,
  rows: ROWS,
  cellW: CELL_W,
  cellH: CELL_H,
  labelH: LABEL_H,
  pad: PAD,
  width: COLS * CELL_W + (COLS + 1) * PAD, // 1928
  height: ROWS * (CELL_H + LABEL_H) + (ROWS + 1) * PAD, // 3648
} as const;

// warm hex fallbacks, matched to the generator's ink/paper tokens.
const INK = "#1a1712";
const PAPER = "#fbfaf6";

// A rasterizer has no CSS engine, so resolve the generator's `var(--token, #hex)`
// colors to their committed hex fallback before rendering.
const resolveVars = (svg: string): string =>
  svg.replace(/var\(--[a-z]+,\s*(#[0-9a-fA-F]{3,8})\)/g, "$1");

/** Print separation: drop the opaque paper ground (the garment *is* the paper) and
 *  resolve colors, leaving ink strokes on transparency. */
export const forPrint = (svg: string): string =>
  resolveVars(svg.replace(/<rect\b[^>]*--paper[^>]*\/>/, ""));

export interface ContactCell {
  readonly def: DesignDef;
  readonly label: string;
}

// Strip the outer <svg> wrapper and the a11y title/desc (their ids would collide
// across 12 cells) so the artwork can nest inside a grid cell.
const innerArt = (svg: string): string =>
  svg
    .replace(/^<svg\b[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/, "")
    .replace(/<desc\b[^>]*>[\s\S]*?<\/desc>/, "");

const escText = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Compose the launch drop into one labeled 3×4 grid SVG for human sign-off. */
export function composeContactSheet(cells: readonly ContactCell[]): string {
  const { cols, cellW, cellH, labelH, pad, width, height } = contactSheet;
  const tiles = cells.map((cell, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (cellW + pad);
    const y = pad + row * (cellH + labelH + pad);
    const art = resolveVars(innerArt(generate(cell.def)));
    const label = escText(cell.label.toUpperCase());
    return (
      `<svg x="${x}" y="${y}" width="${cellW}" height="${cellH}" viewBox="0 0 1200 1600">${art}</svg>` +
      `<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" fill="none" stroke="${INK}" stroke-width="1"/>` +
      `<text x="${x + cellW / 2}" y="${y + cellH + labelH * 0.62}" fill="${INK}" ` +
      `font-family="sans-serif" font-size="24" letter-spacing="2" text-anchor="middle">${label}</text>`
    );
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    `<rect width="${width}" height="${height}" fill="${PAPER}"/>` +
    tiles.join("") +
    `</svg>`
  );
}
