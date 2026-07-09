"use client";
// client-justified: the cart drawer is island #3 (design decision 1a). Browsing
// and every cart mutation already work with JS off — each control is a form post
// to a server function. This island layers optimism only: it echoes quantity
// changes instantly, then reconciles to the server's cart or rolls back and shows
// the UserError beside the line. It owns zero money math — amounts are Money
// values from the confirmed cart, printed through Money.format.
import { useCallback, useState, useTransition, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Money, CommerceError } from "@kernel/model";
import type { Cart } from "@kernel/model";
import type { Result } from "@kernel/core/result";
import {
  init,
  optimisticQuantity,
  optimisticRemove,
  reconcile,
  rollback,
  type OptimisticState,
} from "@app/functions/optimistic";

type CartResult = Result<CommerceError, Cart>;

export interface CartIslandProps {
  readonly cart: Cart;
  readonly onUpdate: (lineId: string, quantity: number) => Promise<CartResult>;
  readonly onRemove: (lineId: string) => Promise<CartResult>;
}

interface LineError {
  readonly lineId: string;
  readonly message: string;
}

export function CartIsland({ cart, onUpdate, onRemove }: CartIslandProps): ReactNode {
  const [state, setState] = useState<OptimisticState>(() => init(cart));
  const [error, setError] = useState<LineError | undefined>(undefined);
  const [, startTransition] = useTransition();

  // One reconcile/rollback path for both mutations: apply the optimistic view,
  // fire the server action, then adopt the server cart or revert and surface why.
  const run = useCallback(
    (lineId: string, optimistic: OptimisticState, action: () => Promise<CartResult>) => {
      setError(undefined);
      setState(optimistic);
      startTransition(async () => {
        const result = await action();
        if (result.kind === "ok") {
          setState(reconcile(result.value));
        } else {
          setState((prev) => rollback(prev));
          setError({ lineId, message: CommerceError.message(result.error) });
        }
      });
    },
    [],
  );

  const changeQty = (lineId: string, quantity: number): void =>
    run(lineId, optimisticQuantity(state, lineId, quantity), () => onUpdate(lineId, quantity));

  const remove = (lineId: string): void =>
    run(lineId, optimisticRemove(state, lineId), () => onRemove(lineId));

  const { view } = state;

  return (
    <Dialog.Root>
      <Dialog.Trigger className="cart__open" aria-label={`cart, ${view.itemCount} items`}>
        cart · {view.itemCount}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="cart__backdrop" />
        <Dialog.Popup className="cart__popup" data-settling={view.settling ? "" : undefined}>
          <Dialog.Title className="cart__title">your cart</Dialog.Title>

          {view.lines.length === 0 ? (
            <p className="cart__empty">nothing yet.</p>
          ) : (
            <ul className="cart__lines">
              {view.lines.map((line) => (
                <li key={line.id} className="cart__line" data-pending={line.pending ? "" : undefined}>
                  <span className="cart__line-title">
                    {line.title} — {line.size}
                  </span>
                  <span className="cart__line-unit">{Money.format(line.unitPrice)}</span>
                  <span className="cart__qty">
                    <button
                      type="button"
                      className="cart__step"
                      aria-label={`decrease ${line.title}`}
                      disabled={view.settling}
                      onClick={() => changeQty(line.id, line.quantity - 1)}
                    >
                      −
                    </button>
                    <span className="cart__qty-value">{line.quantity}</span>
                    <button
                      type="button"
                      className="cart__step"
                      aria-label={`increase ${line.title}`}
                      disabled={view.settling}
                      onClick={() => changeQty(line.id, line.quantity + 1)}
                    >
                      +
                    </button>
                  </span>
                  <span className="cart__line-total">{Money.format(line.lineTotal)}</span>
                  <button
                    type="button"
                    className="cart__remove"
                    disabled={view.settling}
                    onClick={() => remove(line.id)}
                  >
                    remove
                  </button>
                  {error?.lineId === line.id ? (
                    <span className="cart__error" role="alert">
                      {error.message}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          <footer className="cart__summary">
            <span className="cart__summary-row">
              <span>subtotal</span>
              <span>{Money.format(view.subtotal)}</span>
            </span>
            <span className="cart__summary-row cart__summary-row--total">
              <span>total</span>
              <span>{Money.format(view.total)}</span>
            </span>
            <a className="cart__checkout" href="/checkout" aria-disabled={view.lines.length === 0}>
              checkout
            </a>
          </footer>

          <Dialog.Close className="cart__close">keep breaking</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
