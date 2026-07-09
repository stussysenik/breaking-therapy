// Fixture PaymentPort — a pure, deterministic stand-in over the fixture cart, so
// the payment lifecycle (session init → cart completion → order) runs in tests
// and local dev with no Stripe and no network. The "client secret" is a fixed
// string shaped like Stripe's, carrying no card data; completion turns the cart
// into an order whose total is the cart's own backend-derived total.
import { ok, err } from "@kernel/core/result";
import { CommerceError } from "@kernel/model";
import type { Order } from "@kernel/model";
import type { CartId } from "@kernel/core/brand";
import type { CommercePort } from "@ports/commerce";
import type { PaymentPort, PaymentResult, PaymentSession } from "@ports/payment";

export const makeFixturePayment = (commerce: CommercePort): PaymentPort => {
  const loadPayable = async (id: CartId) => {
    const cart = await commerce.getCart(id);
    if (cart.kind === "err") return cart;
    if (cart.value.lines.length === 0)
      return err<CommerceError, typeof cart.value>(
        CommerceError.userError("cannot pay for an empty cart"),
      );
    return cart;
  };

  return {
    async initiate(id): PaymentResult<PaymentSession> {
      const cart = await loadPayable(id);
      if (cart.kind === "err") return cart;
      return ok({ provider: "stripe", clientSecret: `pi_${id}_secret_fixture` });
    },

    async complete(id): PaymentResult<Order> {
      const cart = await loadPayable(id);
      if (cart.kind === "err") return cart;
      return ok({ id: `order_${id}`, total: cart.value.total });
    },
  };
};
