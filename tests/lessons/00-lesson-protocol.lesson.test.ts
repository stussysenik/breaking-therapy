/**
 * @concept The lesson protocol audits itself. This meta-lesson defines what a
 *   well-formed lesson is and proves the convention holds across the suite.
 * @why breaking-therapy is built teacher->student: a spec author writes failing
 *   lessons with intent, the implementing agent turns them green. If lessons can
 *   be skipped, unnamed, or undocumented, the protocol stops being a contract.
 * @done Every tests/lessons/*.lesson.test.ts matches NN-<topic>, opens with a
 *   doc comment carrying @concept/@why/@done, contains no .skip/.todo, and src/
 *   carries no @ts-ignore / `as any` compiler escape hatches.
 */
import { describe, expect, it } from "vitest";
import { collect, LESSONS, srcFiles, stripCommentsAndStrings } from "./_support";

const lessons = collect(LESSONS, [".lesson.test.ts"]);

describe("lesson protocol (meta)", () => {
  it("finds lesson files to audit", () => {
    expect(lessons.length).toBeGreaterThan(0);
  });

  it("every lesson is named NN-<topic>.lesson.test.ts", () => {
    const pattern = /^\d{2}-[a-z0-9-]+\.lesson\.test\.ts$/;
    for (const f of lessons) {
      const base = f.path.split("/").pop() ?? "";
      expect(base, `bad lesson filename: ${f.path}`).toMatch(pattern);
    }
  });

  it("every lesson opens with a @concept/@why/@done doc comment", () => {
    for (const f of lessons) {
      const head = f.text.slice(0, 800);
      expect(head, `${f.path} missing doc comment`).toMatch(/\/\*\*/);
      for (const tag of ["@concept", "@why", "@done"]) {
        expect(f.text.slice(0, 1200), `${f.path} missing ${tag}`).toContain(tag);
      }
    }
  });

  it("no lesson is skipped, todo'd, or has commented-out assertions", () => {
    const banned = /\b(?:describe|it|test)\s*\.\s*(?:skip|todo)\b|\bxit\b|\bxdescribe\b/;
    for (const f of lessons) {
      const code = stripCommentsAndStrings(f.text);
      expect(banned.test(code), `${f.path} contains a skipped/todo test`).toBe(false);
      expect(
        /\/\/\s*expect\(/.test(f.text),
        `${f.path} has a commented-out expect()`,
      ).toBe(false);
    }
  });

  it("src/ contains no compiler escape hatches (@ts-ignore / as any)", () => {
    for (const f of srcFiles()) {
      expect(f.text, `${f.path} uses @ts-ignore`).not.toMatch(/@ts-ignore/);
      expect(f.text, `${f.path} uses @ts-nocheck`).not.toMatch(/@ts-nocheck/);
      const code = stripCommentsAndStrings(f.text);
      expect(/\bas\s+any\b/.test(code), `${f.path} uses \`as any\``).toBe(false);
    }
  });
});
