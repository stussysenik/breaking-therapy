/**
 * @concept The parametric tee generator: a pure function from a validated design
 *   definition to a deterministic SVG string with fixed command structure.
 * @why A design is data, not a file. Byte-determinism makes designs snapshot-
 *   testable and print-reproducible; fixed command structure lets any two
 *   designs morph natively in Motion. Validation-as-Result keeps bad manifests
 *   from ever reaching the renderer.
 * @done Same definition -> byte-identical SVG; changing seed or any topology
 *   parameter changes the SVG; output is valid SVG with the expected viewBox and
 *   accessible name; the smart constructor rejects invalid input as a value.
 */
import { describe, expect, it } from "vitest";
import { DesignDef, generate, designCanvas, type RawDesign } from "@kernel/design";

const base: RawDesign = {
  statement: "you are not the trend",
  seed: 12345,
  topology: { density: 6, winding: 1, distortion: 0.4 },
};

const build = (raw: RawDesign) => {
  const d = DesignDef.make(raw);
  if (d.kind === "err") throw new Error(d.error.reason);
  return generate(d.value);
};

describe("parametric generator — determinism", () => {
  it("same definition yields byte-identical SVG", () => {
    expect(build(base)).toBe(build(base));
  });
});

describe("parametric generator — parameters parameterize", () => {
  it("changing the seed changes the SVG", () => {
    expect(build(base)).not.toBe(build({ ...base, seed: 999 }));
  });
  it("changing any topology parameter changes the SVG", () => {
    expect(build(base)).not.toBe(build({ ...base, topology: { ...base.topology, density: 9 } }));
    expect(build(base)).not.toBe(build({ ...base, topology: { ...base.topology, winding: 0.5 } }));
    expect(build(base)).not.toBe(build({ ...base, topology: { ...base.topology, distortion: 0.9 } }));
  });
});

describe("parametric generator — valid SVG output", () => {
  const svg = build(base);
  it("has the expected root viewBox", () => {
    expect(svg).toContain(`viewBox="0 0 ${designCanvas.W} ${designCanvas.H}"`);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.trimEnd().endsWith("</svg>")).toBe(true);
  });
  it("exposes an accessible name (title) carrying the statement", () => {
    expect(svg).toMatch(/role="img"/);
    expect(svg).toMatch(/aria-labelledby=/);
    expect(svg).toContain("<title id=\"bt-title\">you are not the trend</title>");
  });
  it("emits a fixed command structure (K paths, S cubic segments each)", () => {
    const paths = svg.match(/<path /g) ?? [];
    expect(paths.length).toBe(designCanvas.loops);
    const firstPath = svg.match(/ d="([^"]+)"/)?.[1] ?? "";
    expect((firstPath.match(/C/g) ?? []).length).toBe(designCanvas.segments);
    expect(firstPath.startsWith("M")).toBe(true);
    expect(firstPath.endsWith("Z")).toBe(true);
  });
  it("uses token-driven ink/paper (CSS custom properties)", () => {
    expect(svg).toContain("var(--ink");
    expect(svg).toContain("var(--paper");
  });
});

describe("parametric generator — validation as Result", () => {
  it("rejects an empty statement without throwing", () => {
    const r = DesignDef.make({ ...base, statement: "  " });
    expect(r.kind).toBe("err");
  });
  it("rejects out-of-range topology and bad seeds without throwing", () => {
    expect(DesignDef.make({ ...base, topology: { ...base.topology, density: 99 } }).kind).toBe("err");
    expect(DesignDef.make({ ...base, seed: -1 }).kind).toBe("err");
    expect(() => DesignDef.make({ ...base, seed: Number.NaN })).not.toThrow();
  });
});
