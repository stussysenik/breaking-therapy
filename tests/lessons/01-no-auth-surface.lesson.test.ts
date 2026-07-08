/**
 * @concept Zero authentication surface. The storefront is guest-only by
 *   construction; auth cannot enter via copy-paste or a stray starter remnant.
 * @why A storefront with no accounts has nothing to log into, no password to
 *   leak, no permission model to get wrong. Guest-only is a security posture,
 *   not a missing feature — and a writable surface without auth would be
 *   publicly writable, so provisioning stays in Medusa Admin.
 * @done src/ contains no auth vocabulary (login/logout/password/authenticate/
 *   customer-account) and never calls Medusa's /store/customers auth endpoints.
 */
import { describe, expect, it } from "vitest";
import { srcFiles, stripCommentsAndStrings } from "./_support";

describe("no auth surface", () => {
  it("src/ contains no authentication vocabulary", () => {
    // Word-boundary matches on real code only (comments/strings stripped).
    const banned = /\b(?:login|logout|signin|signout|authenticate|password|passwd)\b/i;
    for (const f of srcFiles()) {
      const code = stripCommentsAndStrings(f.text);
      const m = code.match(banned);
      expect(m, `${f.path} references auth: ${m?.[0]}`).toBeNull();
    }
  });

  it("src/ never calls Medusa customer/auth endpoints", () => {
    const bannedRoutes = /\/(?:store\/customers|auth\/customer|admin\/)/;
    for (const f of srcFiles()) {
      expect(f.text, `${f.path} hits a customer/auth/admin route`).not.toMatch(
        bannedRoutes,
      );
    }
  });
});
