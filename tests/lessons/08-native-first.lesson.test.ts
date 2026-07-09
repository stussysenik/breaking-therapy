/**
 * @concept Client JS is a scarce, budgeted resource. Every "use client" island
 *   is an audited exception carrying a written justification; the whole app is
 *   allowed at most five.
 * @why "Least interactive, native as much as we can." Browsing and cart mutation
 *   work with JS disabled because every mutation is a form post to a server
 *   function. Islands (WebGL, motion, cart optimism, payment) earn their place
 *   one at a time — an unbounded client surface is how server-first rots.
 * @done Each file with a "use client" directive is on the allowlist (<= 5) and
 *   carries a `client-justified:` comment; no un-justified islands exist.
 */
import { describe, expect, it } from "vitest";
import { srcFiles } from "./_support";

const MAX_ISLANDS = 5;

// The sanctioned client islands (design decision 1a). A file is allowed a
// "use client" directive only if it appears here and explains itself.
const ALLOWLIST = new Set<string>([
  "src/app/components/webgl/SceneCanvas.tsx",
  "src/app/components/motion/index.tsx",
  "src/app/components/cart/CartIsland.tsx",
  "src/app/components/payment/PaymentStep.tsx",
  "src/app/components/story/StoryPage.tsx",
]);

const hasUseClient = (text: string): boolean =>
  /^\s*["']use client["']\s*;?/m.test(text.split("\n").slice(0, 5).join("\n"));

describe("native-first client-JS budget", () => {
  const clientFiles = srcFiles().filter((f) => hasUseClient(f.text));

  it("no more than five client islands exist", () => {
    expect(clientFiles.length).toBeLessThanOrEqual(MAX_ISLANDS);
  });

  it("the allowlist itself stays within budget", () => {
    expect(ALLOWLIST.size).toBeLessThanOrEqual(MAX_ISLANDS);
  });

  it("every client island is allowlisted and justified", () => {
    for (const f of clientFiles) {
      expect(ALLOWLIST.has(f.path), `${f.path} is a client island but not allowlisted`).toBe(
        true,
      );
      expect(
        /client-justified:/i.test(f.text),
        `${f.path} lacks a client-justified: comment`,
      ).toBe(true);
    }
  });
});
