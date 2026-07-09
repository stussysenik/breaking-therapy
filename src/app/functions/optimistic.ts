// Pure optimistic-cart reducer. UI = f(state): the CartIsland dispatches intents
// and renders a CartView; this module owns the state transitions — and it never
// does money math. An optimistic edit changes quantities / line presence and
// flags the cart "settling"; every displayed amount stays a Money value taken
// verbatim from a server-confirmed Cart (formatted later by Money.format), so a
// rollback is just "re-derive the view from the confirmed cart". No `.amount`
// arithmetic lives here or in the island — that is the whole point.
import type { Cart, CartLine, Money } from "@kernel/model";
import { Cart as CartOps } from "@kernel/model";
import type { CartId } from "@kernel/core/brand";

export interface CartLineView extends CartLine {
  readonly pending: boolean; // an in-flight quantity change / removal for this line
}

export interface CartView {
  readonly id: CartId;
  readonly currencyCode: string;
  readonly lines: ReadonlyArray<CartLineView>;
  readonly subtotal: Money; // straight from the confirmed cart — never recomputed
  readonly total: Money;
  readonly itemCount: number; // a count of units, not money
  readonly settling: boolean; // a mutation is awaiting the server
}

export interface OptimisticState {
  readonly confirmed: Cart; // last server-confirmed cart — the money source of truth
  readonly view: CartView; // what to render right now
}

const viewOf = (cart: Cart, settling: boolean): CartView => ({
  id: cart.id,
  currencyCode: cart.currencyCode,
  lines: cart.lines.map((l) => ({ ...l, pending: false })),
  subtotal: cart.subtotal,
  total: cart.total,
  itemCount: CartOps.itemCount(cart),
  settling,
});

/** Start from a confirmed server cart with nothing pending. */
export const init = (cart: Cart): OptimisticState => ({ confirmed: cart, view: viewOf(cart, false) });

/** Optimistically set a line's quantity (<= 0 hides it, an optimistic removal).
 *  Line money is carried over untouched; the cart totals stay the confirmed ones. */
export const optimisticQuantity = (
  state: OptimisticState,
  lineId: string,
  quantity: number,
): OptimisticState => {
  const lines: CartLineView[] = [];
  for (const l of state.confirmed.lines) {
    if (l.id !== lineId) {
      lines.push({ ...l, pending: false });
    } else if (quantity > 0) {
      lines.push({ ...l, quantity, pending: true });
    }
    // quantity <= 0 on the target line → omit it (optimistic remove)
  }
  return {
    ...state,
    view: {
      ...state.view,
      lines,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      settling: true,
    },
  };
};

/** Optimistically drop a line. */
export const optimisticRemove = (state: OptimisticState, lineId: string): OptimisticState =>
  optimisticQuantity(state, lineId, 0);

/** The server answered ok: adopt its cart as the new confirmed truth. */
export const reconcile = (server: Cart): OptimisticState => init(server);

/** The server rejected (UserError): discard the optimism, keep the confirmed cart. */
export const rollback = (state: OptimisticState): OptimisticState => ({
  confirmed: state.confirmed,
  view: viewOf(state.confirmed, false),
});
