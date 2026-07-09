// SessionPort — the guest's only server-side identity: a Medusa CartId carried in
// a first-party cookie. No accounts, no tokens, no user record; the cart id is the
// whole session. Reads are synchronous (the cookie is already parsed from the
// request); writes queue a Set-Cookie on the response. Adapters implement it
// (cookie for the worker, in-memory for tests), so cart functions never touch HTTP.
import type { CartId } from "@kernel/core/brand";

export interface SessionPort {
  /** The current cart id, or undefined when the guest has no cart yet. */
  getCartId(): CartId | undefined;
  /** Bind a freshly created cart to this session (HTTP-only Set-Cookie). */
  setCartId(id: CartId): void;
  /** Forget the cart (e.g. after the order completes). */
  clear(): void;
}
