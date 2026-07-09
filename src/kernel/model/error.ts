// CommerceError — the single failure vocabulary every CommercePort method speaks.
// A kind-tagged union: NotFound (missing resource), UserError (a rejection the
// buyer can act on, e.g. out of stock), Unavailable (backend/network fault). No
// method throws; callers match on `kind`.
import { assertNever } from "../core/assert";

export type CommerceError =
  | { readonly kind: "not-found"; readonly handle: string }
  | { readonly kind: "user-error"; readonly message: string }
  | { readonly kind: "unavailable"; readonly reason: string };

export const CommerceError = {
  notFound: (handle: string): CommerceError => ({ kind: "not-found", handle }),
  userError: (message: string): CommerceError => ({ kind: "user-error", message }),
  unavailable: (reason: string): CommerceError => ({ kind: "unavailable", reason }),

  /** Human-facing sentence, exhaustively matched. */
  message: (e: CommerceError): string => {
    switch (e.kind) {
      case "not-found":
        return `not found: ${e.handle}`;
      case "user-error":
        return e.message;
      case "unavailable":
        return e.reason;
      default:
        return assertNever(e);
    }
  },
} as const;
