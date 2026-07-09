// Payment server functions — a pure factory over PaymentPort + SessionPort, like
// the cart actions. `begin` opens the provider session for the cookie's cart and
// returns a client secret for the Payment Element; `complete` places the order
// and, on success, clears the cart cookie (guest-only: there is no order history
// to keep it around for). Nothing throws — every path is a Result value.
import { err } from "@kernel/core/result";
import { CommerceError } from "@kernel/model";
import type { Order } from "@kernel/model";
import type { PaymentPort, PaymentResult, PaymentSession } from "@ports/payment";
import type { SessionPort } from "@ports/session";

export interface PaymentDeps {
  readonly payment: PaymentPort;
  readonly session: SessionPort;
}

export interface PaymentActions {
  /** Open the payment session for the current cart (needs a cart cookie). */
  begin(): PaymentResult<PaymentSession>;
  /** Complete the cart into an order; clears the cart cookie on success. */
  complete(): PaymentResult<Order>;
}

export const makePaymentActions = (deps: PaymentDeps): PaymentActions => {
  const { payment, session } = deps;
  return {
    async begin(): PaymentResult<PaymentSession> {
      const id = session.getCartId();
      if (!id) return err(CommerceError.notFound("cart"));
      return payment.initiate(id);
    },

    async complete(): PaymentResult<Order> {
      const id = session.getCartId();
      if (!id) return err(CommerceError.notFound("cart"));
      const order = await payment.complete(id);
      if (order.kind === "ok") session.clear(); // order placed; forget the guest cart
      return order;
    },
  };
};
