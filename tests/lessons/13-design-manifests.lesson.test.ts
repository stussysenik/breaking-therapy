/**
 * @concept The launch drop as committed data: exactly 12 design manifests in
 *   `designs/<handle>.json`, each paired with a reference SVG that is byte-identical
 *   to a fresh render of that manifest.
 * @why Designs are data under version control, not opaque binaries. Pinning the
 *   count fixes the drop; validating every manifest through the runtime's own smart
 *   constructors keeps a malformed seed/topology from ever shipping; the round-trip
 *   against the committed SVG proves the reference asset is reproducible from its
 *   manifest and can never silently drift from the generator.
 * @done designs/ holds exactly 12 .json manifests; handles are unique, URL-safe,
 *   and match their filename; every manifest is a valid DesignDef; and for each,
 *   generate(manifest) equals the committed designs/<handle>.svg byte-for-byte.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DesignDef, generate, type RawDesign } from "@kernel/design";
import { Handle } from "@kernel/core/brand";
import { ROOT } from "./_support";

const DESIGNS = join(ROOT, "designs");

const manifestFiles = readdirSync(DESIGNS)
  .filter((n) => n.endsWith(".json"))
  .sort();

const load = (file: string): RawDesign & { handle: string } =>
  JSON.parse(readFileSync(join(DESIGNS, file), "utf8")) as RawDesign & { handle: string };

describe("launch drop — the count is exactly 12", () => {
  it("designs/ holds exactly 12 manifests", () => {
    expect(manifestFiles.length).toBe(12);
  });
});

describe("launch drop — handles are unique and URL-safe", () => {
  const handles = manifestFiles.map((f) => load(f).handle);

  it("every handle is url-safe kebab-case", () => {
    for (const h of handles) {
      expect(Handle.make(h).kind, `handle not url-safe: ${h}`).toBe("ok");
    }
  });

  it("handles are unique", () => {
    expect(new Set(handles).size).toBe(handles.length);
  });

  it("each manifest's handle matches its filename", () => {
    for (const f of manifestFiles) {
      expect(`${load(f).handle}.json`).toBe(f);
    }
  });
});

describe("launch drop — every manifest round-trips to its committed SVG", () => {
  for (const file of manifestFiles) {
    it(`${file} is a valid DesignDef whose render matches the reference SVG`, () => {
      const def = DesignDef.make(load(file));
      expect(def.kind, `invalid manifest ${file}`).toBe("ok");
      if (def.kind === "err") return; // narrowed; the assertion above already failed

      const reference = readFileSync(join(DESIGNS, file.replace(/\.json$/, ".svg")), "utf8");
      expect(generate(def.value)).toBe(reference);
    });
  }
});
