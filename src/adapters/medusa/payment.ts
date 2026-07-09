// The Medusa PaymentPort — SDK-free, like the commerce adapter. It depends on a
// PaymentSource seam (the SDK client lives in source.ts) so the mapping and every
// SDK-failure → CommerceError translation stay pure and unit-testable with a fake
// source. `initiate` returns only the provider client secret; `complete` maps the
// placed order, and a completion that comes back as a cart-with-error (payment not
// authorized) is a UserError value the checkout can render.
import { ok, err } from "@kernel/core/result";
import { CommerceError } from "@kernel/model";
import type { Order } from "@kernel/model";
import type { HttpTypes } from "@medusajs/types";
import type { PaymentPort, PaymentResult, PaymentSession } from "@ports/payment";
import { mapOrder } from "./mapping";
import { translate } from "./errors";

/** The SDK-facing payment seam. `complete` yields either the order or the reason
 *  the backend refused to place it (both never throw across the boundary here). */
export interface PaymentSource {
  initiate(cartId: string): Promise<{ readonly clientSecret: string; readonly provider: string }>;
  complete(
    cartId: string,
  ): Promise<
    { readonly order: HttpTypes.StoreOrder } | { readonly error: string }
  >;
}

export interface MedusaPaymentDeps {
  readonly source: PaymentSource;
}

export const makeMedusaPayment = (deps: MedusaPaymentDeps): PaymentPort => {
  const { source } = deps;
  return {
    async initiate(id): PaymentResult<PaymentSession> {
      try {
        const { clientSecret, provider } = await source.initiate(id);
        if (clientSecret === "")
          return err(CommerceError.unavailable("payment session has no client secret"));
        return ok({ provider, clientSecret });
      } catch (e) {
        return err(translate(e));
      }
    },

    async complete(id): PaymentResult<Order> {
      try {
        const result = await source.complete(id);
        return "order" in result
          ? mapOrder(result.order)
          : err(CommerceError.userError(result.error));
      } catch (e) {
        return err(translate(e));
      }
    },
  };
};
