// A placed order — the terminal fact of checkout. Guest-only, so there is no
// order history and nothing to look up later; the confirmation statement shows
// the id and the backend-quoted total, then the cart cookie is cleared. Money is
// a Money value from the backend, never recomputed.
import type { Money } from "./money";

export interface Order {
  readonly id: string;
  readonly total: Money;
}
