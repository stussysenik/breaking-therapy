// PaymentPort — payment as its own boundary, separate from CommercePort (a cart
// and a payment are different responsibilities). `initiate` opens a provider
// session and returns only a client secret — never card data, which lives solely
// inside the provider's iframe. `complete` turns the paid cart into an Order.
// Failures are CommerceError values (the shared commerce vocabulary), never throws.
import type { Result } from "@kernel/core/result";
import type { CartId } from "@kernel/core/brand";
import type { CommerceError, Order } from "@kernel/model";

export type PaymentResult<A> = Promise<Result<CommerceError, A>>;

export interface PaymentSession {
  readonly provider: string; // e.g. "stripe"
  readonly clientSecret: string; // handed to the Payment Element; not a credential
}

export interface PaymentPort {
  /** Open (or reuse) the provider payment session for a cart. */
  initiate(id: CartId): PaymentResult<PaymentSession>;
  /** Complete the cart into an order once the provider confirms payment. */
  complete(id: CartId): PaymentResult<Order>;
}
