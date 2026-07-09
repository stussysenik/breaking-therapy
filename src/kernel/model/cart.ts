// The cart domain: a readonly snapshot the backend reprices on every mutation.
// subtotal/total are Money fields the adapter derives — the client never does
// arithmetic on line prices, it only formats these. Companion holds inert reads.
import type { CartId } from "../core/brand";
import type { Money } from "./money";

export interface CartLine {
  readonly id: string; // opaque backend line-item id
  readonly variantId: string;
  readonly title: string;
  readonly size: string;
  readonly quantity: number;
  readonly unitPrice: Money;
  readonly lineTotal: Money;
}

export interface Cart {
  readonly id: CartId;
  readonly currencyCode: string;
  readonly lines: ReadonlyArray<CartLine>;
  readonly subtotal: Money;
  readonly total: Money;
}

export const Cart = {
  isEmpty: (c: Cart): boolean => c.lines.length === 0,
  itemCount: (c: Cart): number => c.lines.reduce((n, l) => n + l.quantity, 0),
} as const;
