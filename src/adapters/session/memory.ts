// In-memory SessionPort — a single mutable cell holding the current CartId. Used
// by lesson tests and local dev where there is no HTTP cookie; the cookie adapter
// is the real thing. Deliberately trivial: it just remembers the last id set.
import type { CartId } from "@kernel/core/brand";
import type { SessionPort } from "@ports/session";

export const makeMemorySession = (initial?: CartId): SessionPort => {
  let cartId: CartId | undefined = initial;
  return {
    getCartId: () => cartId,
    setCartId: (id) => {
      cartId = id;
    },
    clear: () => {
      cartId = undefined;
    },
  };
};
