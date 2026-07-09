// Money is a branded record of integer minor units + an ISO-4217 currency code.
// The only way to build one is Money.make, so a raw number can never masquerade
// as a price. Arithmetic returns Result (currency mismatch is a typed error);
// format is presentation-only — the sole sanctioned "leave money-land" edge.
import { type Result, ok, err } from "../core/result";
import type { Brand } from "../core/brand";

export type Money = Brand<{ readonly amount: number; readonly currencyCode: string }, "Money">;

export type MoneyError = { readonly kind: "invalid-money"; readonly reason: string };
const bad = (reason: string): MoneyError => ({ kind: "invalid-money", reason });

const isCurrency = (c: string): boolean => /^[A-Z]{3}$/.test(c);

/** The currency's intrinsic minor-unit exponent (USD→2, JPY→0), locale-free. */
const exponentOf = (currencyCode: string): number =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: currencyCode }).resolvedOptions()
    .maximumFractionDigits ?? 2;

export const Money = {
  make(amount: number, currencyCode: string): Result<MoneyError, Money> {
    if (!Number.isInteger(amount)) return err(bad(`amount not integer minor units: ${amount}`));
    if (!isCurrency(currencyCode)) return err(bad(`currency not ISO-4217: ${currencyCode}`));
    return ok({ amount, currencyCode } as Money);
  },

  /** Backends (Medusa) quote decimal major units; convert to minor by exponent. */
  fromMajor(amount: number, currencyCode: string): Result<MoneyError, Money> {
    if (!Number.isFinite(amount)) return err(bad(`amount not finite: ${amount}`));
    if (!isCurrency(currencyCode)) return err(bad(`currency not ISO-4217: ${currencyCode}`));
    return Money.make(Math.round(amount * 10 ** exponentOf(currencyCode)), currencyCode);
  },

  zero(currencyCode: string): Result<MoneyError, Money> {
    return Money.make(0, currencyCode);
  },

  /** Scale by a non-negative integer quantity (line total = unit × qty). */
  times(m: Money, qty: number): Result<MoneyError, Money> {
    if (!Number.isInteger(qty) || qty < 0) return err(bad(`quantity invalid: ${qty}`));
    return Money.make(m.amount * qty, m.currencyCode);
  },

  /** Sum monies of one currency; a mismatch is a value, never a coercion. */
  sum(monies: ReadonlyArray<Money>, currencyCode: string): Result<MoneyError, Money> {
    let acc = 0;
    for (const m of monies) {
      if (m.currencyCode !== currencyCode)
        return err(bad(`currency mismatch: ${m.currencyCode} in a ${currencyCode} sum`));
      acc += m.amount;
    }
    return Money.make(acc, currencyCode);
  },

  /** Presentation only — minor units → localized currency string via Intl. */
  format(m: Money, locale?: string): string {
    const digits = exponentOf(m.currencyCode);
    return new Intl.NumberFormat(locale, { style: "currency", currency: m.currencyCode }).format(
      m.amount / 10 ** digits,
    );
  },
} as const;
