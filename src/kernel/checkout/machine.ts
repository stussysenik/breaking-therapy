// The checkout state machine — begin + transition, both total functions that
// return a value for every input. `begin` refuses an empty cart; `transition`
// advances the chain and turns any out-of-order event into an OutOfOrder value
// rather than a mutation. The switch is exhaustive (assertNever guards the last
// case), so adding a state without wiring its transition is a compile error.
import { type Result, ok, err } from "../core/result";
import { assertNever } from "../core/assert";
import { Cart } from "../model/cart";
import { CheckoutError } from "./error";
import type { CheckoutState, Contact, ShippingOption } from "./state";

export type CheckoutEvent =
  | { readonly kind: "provide-contact"; readonly contact: Contact }
  | { readonly kind: "choose-shipping"; readonly option: ShippingOption }
  | { readonly kind: "request-payment" }
  | { readonly kind: "complete"; readonly orderId: string };

/** Enter checkout from a cart. An empty cart has nothing to buy — a typed refusal. */
export const begin = (cart: Cart): Result<CheckoutError, CheckoutState> =>
  Cart.isEmpty(cart)
    ? err(CheckoutError.emptyCart())
    : ok({ kind: "browsing", cart });

/** Apply an event. Only the one event valid for the current state advances it;
 *  anything else is an OutOfOrder value and the state is left untouched. */
export const transition = (
  state: CheckoutState,
  event: CheckoutEvent,
): Result<CheckoutError, CheckoutState> => {
  const reject = err<CheckoutError, CheckoutState>(
    CheckoutError.outOfOrder(state.kind, event.kind),
  );
  switch (state.kind) {
    case "browsing":
      return event.kind === "provide-contact"
        ? ok({ kind: "addressed", cart: state.cart, contact: event.contact })
        : reject;
    case "addressed":
      return event.kind === "choose-shipping"
        ? ok({
            kind: "shipping-chosen",
            cart: state.cart,
            contact: state.contact,
            shipping: event.option,
          })
        : reject;
    case "shipping-chosen":
      return event.kind === "request-payment"
        ? ok({
            kind: "payment-pending",
            cart: state.cart,
            contact: state.contact,
            shipping: state.shipping,
          })
        : reject;
    case "payment-pending":
      return event.kind === "complete"
        ? ok({ kind: "completed", orderId: event.orderId })
        : reject;
    case "completed":
      return reject; // a placed order is terminal
    default:
      return assertNever(state);
  }
};
