"use client";
// client-justified: payment is island #4 (design decision 1a). Card data must
// never touch our code (SAQ A), so the only payment UI is Stripe's Payment
// Element mounted inside its own iframe with a server-issued client secret. We
// render no card inputs; on Stripe's confirmation the server completes the cart
// into an order. With JS off the <noscript> statement explains that payment needs
// scripts, while every prior checkout step stayed a native form post.
import { useState, type ReactNode } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { Money, CommerceError } from "@kernel/model";
import type { Order } from "@kernel/model";
import type { Result } from "@kernel/core/result";

type CompleteResult = Result<CommerceError, Order>;

export interface PaymentStepProps {
  readonly publishableKey: string;
  readonly clientSecret: string;
  readonly returnUrl: string;
  /** Server function: complete the paid cart into an order. */
  readonly onComplete: () => Promise<CompleteResult>;
}

type Phase = "idle" | "confirming" | "placed";

function PaymentForm({
  returnUrl,
  onComplete,
}: Pick<PaymentStepProps, "returnUrl" | "onComplete">): ReactNode {
  const stripe = useStripe();
  const elements = useElements();
  const [phase, setPhase] = useState<Phase>("idle");
  const [order, setOrder] = useState<Order | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);

  const submit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!stripe || !elements) return; // Stripe.js not ready yet
    setError(undefined);
    setPhase("confirming");

    const confirmed = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: { return_url: returnUrl },
    });
    if (confirmed.error) {
      setError(confirmed.error.message ?? "payment could not be confirmed");
      setPhase("idle");
      return;
    }

    const placed = await onComplete();
    if (placed.kind === "ok") {
      setOrder(placed.value);
      setPhase("placed");
    } else {
      setError(CommerceError.message(placed.error));
      setPhase("idle");
    }
  };

  if (phase === "placed" && order) {
    return (
      <section className="pay__done" role="status">
        <p className="pay__statement">it&rsquo;s yours. we&rsquo;ll make it and send it.</p>
        <p className="pay__order">
          order {order.id} · {Money.format(order.total)}
        </p>
      </section>
    );
  }

  return (
    <form className="pay__form" onSubmit={submit}>
      <PaymentElement />
      {error ? (
        <p className="pay__error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="pay__submit" type="submit" disabled={!stripe || phase === "confirming"}>
        {phase === "confirming" ? "confirming…" : "pay"}
      </button>
    </form>
  );
}

export function PaymentStep({
  publishableKey,
  clientSecret,
  returnUrl,
  onComplete,
}: PaymentStepProps): ReactNode {
  // loadStripe is memoized once per mount; re-running it per render is wasteful.
  const [stripe] = useState(() => loadStripe(publishableKey));

  return (
    <div className="pay">
      <noscript>
        <p className="pay__statement">
          payment needs JavaScript — it runs inside Stripe, not on this page. every step before
          this one works without it.
        </p>
      </noscript>
      <Elements stripe={stripe} options={{ clientSecret }}>
        <PaymentForm returnUrl={returnUrl} onComplete={onComplete} />
      </Elements>
    </div>
  );
}
