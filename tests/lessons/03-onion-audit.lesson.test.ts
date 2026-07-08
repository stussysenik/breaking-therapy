/**
 * @concept The onion. Imports point inward only: kernel -> nothing; ports ->
 *   kernel; adapters -> ports/kernel (+ SDKs, quarantined); app -> anything but
 *   SDKs. Plus the kernel's house rules: errors as values (no throw), no classes,
 *   readonly data, exhaustive switches, no null in exported types.
 * @why This is the load-bearing constraint of the whole codebase. If a page
 *   could import the Medusa SDK directly, or the kernel could call fetch, the
 *   architecture would rot into a ball of mud one convenient import at a time.
 *   A mechanical audit makes the layering impossible to violate by accident.
 * @done The import graph respects ring boundaries; @medusajs/js-sdk appears only
 *   under src/adapters/medusa/; the sole throw is in kernel/core/assert.ts; zero
 *   classes; every switch carries an assertNever default; exported types are
 *   null-free; kernel data is readonly.
 */
import { describe, expect, it } from "vitest";
import { srcFiles, stripCommentsAndStrings, type SourceFile } from "./_support";

const files = srcFiles();

const layerOf = (p: string): "kernel" | "ports" | "adapters" | "app" | "other" => {
  if (p.startsWith("src/kernel/")) return "kernel";
  if (p.startsWith("src/ports/")) return "ports";
  if (p.startsWith("src/adapters/")) return "adapters";
  if (p.startsWith("src/app/") || p === "src/worker.tsx") return "app";
  return "other";
};

/** Module specifiers from import/export-from statements. */
const specifiers = (f: SourceFile): string[] => {
  const out: string[] = [];
  let m: RegExpExecArray | null;
  const from = /\b(?:import|export)\b[^;]*?\bfrom\s*["']([^"']+)["']/g;
  while ((m = from.exec(f.text))) out.push(m[1]!);
  const side = /\bimport\s+["']([^"']+)["']/g; // bare `import "x"`
  while ((m = side.exec(f.text))) out.push(m[1]!);
  return out;
};

type Ring = "kernel" | "ports" | "adapters" | "app" | "external" | "relative";

/** Which onion ring does an import specifier target? */
const ringOfSpec = (s: string): Ring => {
  if (s.startsWith("@kernel")) return "kernel";
  if (s.startsWith("@ports")) return "ports";
  if (s.startsWith("@adapters")) return "adapters";
  if (s.startsWith("@app") || s.startsWith("@design")) return "app";
  if (s.startsWith(".")) return "relative"; // resolved against the file's own layer
  return "external";
};

describe("onion — import direction", () => {
  const allowedInward: Record<string, ReadonlyArray<string>> = {
    kernel: ["kernel"],
    ports: ["kernel", "ports"],
    adapters: ["kernel", "ports", "adapters"],
    app: ["kernel", "ports", "adapters", "app"],
  };

  it("no module imports from a ring outside its own", () => {
    for (const f of files) {
      const layer = layerOf(f.path);
      if (layer === "other") continue;
      for (const spec of specifiers(f)) {
        const ring = ringOfSpec(spec);
        if (ring === "external" || ring === "relative") continue;
        expect(
          allowedInward[layer]!.includes(ring),
          `${f.path} (${layer}) imports ${spec} (${ring}) — outward import`,
        ).toBe(true);
      }
    }
  });

  it("kernel imports nothing external (no SDK, no node, no fetch/Date/Math.random)", () => {
    for (const f of files.filter((x) => layerOf(x.path) === "kernel")) {
      for (const spec of specifiers(f)) {
        expect(
          ringOfSpec(spec) === "external",
          `${f.path} imports external module ${spec}`,
        ).toBe(false);
      }
      const code = stripCommentsAndStrings(f.text);
      expect(/\bfetch\s*\(/.test(code), `${f.path} calls fetch`).toBe(false);
      expect(/\bDate\.now\b/.test(code), `${f.path} uses Date.now`).toBe(false);
      expect(/\bMath\.random\b/.test(code), `${f.path} uses Math.random`).toBe(false);
    }
  });

  it("@medusajs/js-sdk is quarantined to src/adapters/medusa/", () => {
    for (const f of files) {
      const importsSdk = specifiers(f).some((s) => s.startsWith("@medusajs/js-sdk"));
      if (importsSdk) {
        expect(
          f.path.startsWith("src/adapters/medusa/"),
          `${f.path} imports @medusajs/js-sdk outside the medusa adapter`,
        ).toBe(true);
      }
    }
  });
});

describe("onion — kernel house rules", () => {
  it("the only throw in src/ is kernel/core/assert.ts", () => {
    for (const f of files) {
      if (f.path === "src/kernel/core/assert.ts") continue;
      const code = stripCommentsAndStrings(f.text);
      expect(/\bthrow\b/.test(code), `${f.path} throws (use Result instead)`).toBe(false);
    }
  });

  it("no class declarations in src/", () => {
    for (const f of files) {
      const code = stripCommentsAndStrings(f.text);
      expect(/\bclass\s+[A-Za-z_$]/.test(code), `${f.path} declares a class`).toBe(false);
    }
  });

  it("every switch carries an assertNever default", () => {
    for (const f of files) {
      const code = stripCommentsAndStrings(f.text);
      let idx = code.indexOf("switch");
      while (idx !== -1) {
        // brace-match the switch body
        const open = code.indexOf("{", idx);
        let depth = 0;
        let end = open;
        for (let i = open; i < code.length; i++) {
          if (code[i] === "{") depth++;
          else if (code[i] === "}") {
            depth--;
            if (depth === 0) {
              end = i;
              break;
            }
          }
        }
        const body = code.slice(open, end + 1);
        expect(
          /assertNever\s*\(/.test(body),
          `${f.path} has a switch without an assertNever default`,
        ).toBe(true);
        idx = code.indexOf("switch", end + 1);
      }
    }
  });

  it("exported types contain no null", () => {
    for (const f of files) {
      const re = /export\s+(?:type|interface)\s+[A-Za-z0-9_]+[^;{]*(?:\{[\s\S]*?\}|=[^;]+;)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(f.text))) {
        const decl = stripCommentsAndStrings(m[0]);
        expect(/\bnull\b/.test(decl), `${f.path} exports a type containing null`).toBe(
          false,
        );
      }
    }
  });

  it("kernel arrays are readonly (no mutable [] in kernel types)", () => {
    for (const f of files.filter((x) => layerOf(x.path) === "kernel")) {
      const decls = f.text.match(/export\s+(?:type|interface)[\s\S]*?(?:\}|;)/g) ?? [];
      for (const d of decls) {
        // a `: Foo[]` or `: Array<` without a preceding `readonly`/`ReadonlyArray`
        const mutable = /:\s*(?!readonly\b)[A-Za-z0-9_<>| ]+\[\]/.test(d);
        expect(mutable, `${f.path} has a mutable array in an exported type`).toBe(false);
        expect(/\bArray</.test(d), `${f.path} uses Array<> (use ReadonlyArray)`).toBe(
          false,
        );
      }
    }
  });
});
