// The checkout data model: the buyer facts collected along the way and the
// CheckoutState ADT itself. States are a linear chain — Browsing → Addressed →
// ShippingChosen → PaymentPending → Completed — and each later state carries
// everything the earlier ones proved, so an illegal shape (e.g. shipping without
// an address) simply cannot be constructed. Smart constructors validate the leaf
// values (email, address, option) so a state can only hold well-formed data.
import { type Result, ok, err } from "../core/result";
import type { Cart } from "../model/cart";
import type { Money } from "../model/money";
import { CheckoutError } from "./error";

export interface Address {
  readonly name: string;
  readonly line1: string;
  readonly city: string;
  readonly postalCode: string;
  readonly countryCode: string; // ISO-3166-1 alpha-2, lowercase (Medusa convention)
}

export interface Contact {
  readonly email: string;
  readonly address: Address;
}

export interface ShippingOption {
  readonly id: string;
  readonly name: string;
  readonly amount: Money;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTRY = /^[a-z]{2}$/;

export const Contact = {
  /** Build a Contact, rejecting a malformed email or an incomplete address. */
  make(email: string, address: Address): Result<CheckoutError, Contact> {
    const e = email.trim();
    if (!EMAIL.test(e)) return err(CheckoutError.invalidContact(`invalid email: ${email}`));
    for (const [field, value] of [
      ["name", address.name],
      ["line1", address.line1],
      ["city", address.city],
      ["postalCode", address.postalCode],
    ] as const) {
      if (value.trim() === "")
        return err(CheckoutError.invalidContact(`missing address ${field}`));
    }
    if (!COUNTRY.test(address.countryCode))
      return err(CheckoutError.invalidContact(`invalid country: ${address.countryCode}`));
    return ok({ email: e, address });
  },
} as const;

export type CheckoutState =
  | { readonly kind: "browsing"; readonly cart: Cart }
  | { readonly kind: "addressed"; readonly cart: Cart; readonly contact: Contact }
  | {
      readonly kind: "shipping-chosen";
      readonly cart: Cart;
      readonly contact: Contact;
      readonly shipping: ShippingOption;
    }
  | {
      readonly kind: "payment-pending";
      readonly cart: Cart;
      readonly contact: Contact;
      readonly shipping: ShippingOption;
    }
  | { readonly kind: "completed"; readonly orderId: string };
