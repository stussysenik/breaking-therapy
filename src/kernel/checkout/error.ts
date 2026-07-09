// CheckoutError — the failure vocabulary of the checkout machine. EmptyCart (you
// cannot check out nothing), OutOfOrder (an event that doesn't apply to the
// current state, e.g. choosing shipping before an address), and InvalidContact
// (a malformed email/address). Like everywhere else, failures are values.
import { assertNever } from "../core/assert";

export type CheckoutError =
  | { readonly kind: "empty-cart" }
  | { readonly kind: "out-of-order"; readonly from: string; readonly event: string }
  | { readonly kind: "invalid-contact"; readonly reason: string };

export const CheckoutError = {
  emptyCart: (): CheckoutError => ({ kind: "empty-cart" }),
  outOfOrder: (from: string, event: string): CheckoutError => ({ kind: "out-of-order", from, event }),
  invalidContact: (reason: string): CheckoutError => ({ kind: "invalid-contact", reason }),

  message: (e: CheckoutError): string => {
    switch (e.kind) {
      case "empty-cart":
        return "your cart is empty";
      case "out-of-order":
        return `cannot ${e.event} while ${e.from}`;
      case "invalid-contact":
        return e.reason;
      default:
        return assertNever(e);
    }
  },
} as const;
