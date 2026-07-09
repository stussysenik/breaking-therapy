// Shared scanning helpers for static-audit lessons.
// Not a lesson file itself (name doesn't match *.lesson.test.ts) so lesson 00
// never audits it and vitest never collects it as a suite.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const SRC = join(ROOT, "src");
export const LESSONS = join(ROOT, "tests", "lessons");

export interface SourceFile {
  readonly path: string; // repo-relative, forward slashes
  readonly abs: string;
  readonly text: string;
}

const IGNORE = new Set(["node_modules", "dist", ".wrangler", "out"]);

/** Recursively collect files under `dir` matching any of `exts`. Missing dir -> []. */
export function collect(dir: string, exts: readonly string[]): SourceFile[] {
  const files: SourceFile[] = [];
  const walk = (d: string): void => {
    let entries: string[];
    try {
      entries = readdirSync(d);
    } catch {
      return; // directory does not exist yet
    }
    for (const name of entries) {
      if (IGNORE.has(name)) continue;
      const abs = join(d, name);
      if (statSync(abs).isDirectory()) {
        walk(abs);
      } else if (exts.some((e) => name.endsWith(e))) {
        files.push({
          path: relative(ROOT, abs).split("\\").join("/"),
          abs,
          text: readFileSync(abs, "utf8"),
        });
      }
    }
  };
  walk(dir);
  return files;
}

/** All TypeScript/TSX source under src/. */
export const srcFiles = (): SourceFile[] => collect(SRC, [".ts", ".tsx"]);

/** Strip only comments, keeping string/template literals — for scans that must
 *  still see literal arguments like frameloop="demand" or import("motion/react")
 *  while ignoring `<Canvas>` written in a doc comment. */
export function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");
}

/** Strip line (//) and block (/* *\/) comments and string/template literals so
 *  scans match real code, not prose or example strings. Good enough for audits. */
export function stripCommentsAndStrings(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ")
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\]|\\.)*'/g, "''")
    .replace(/`(?:[^`\\]|\\.)*`/g, "``");
}
