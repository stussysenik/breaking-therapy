// Branded types + smart constructors — the TS rendering of Scala opaque types.
// A raw string/number cannot flow where a branded value is required; the only
// way to obtain one is through a validating constructor that returns Result.

import { type Result, ok, err } from "./result";

declare const brand: unique symbol;
export type Brand<T, Tag extends string> = T & { readonly [brand]: Tag };

export type BrandError = { readonly kind: "invalid"; readonly reason: string };
const invalid = (reason: string): BrandError => ({ kind: "invalid", reason });

/** URL-safe product/design handle: lowercase, digits, single hyphens. */
export type Handle = Brand<string, "Handle">;
export const Handle = {
  make(raw: string): Result<BrandError, Handle> {
    if (raw.length === 0) return err(invalid("handle is empty"));
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw))
      return err(invalid(`handle not url-safe kebab-case: ${raw}`));
    return ok(raw as Handle);
  },
} as const;

/** Deterministic PRNG seed: non-negative 32-bit integer. */
export type Seed = Brand<number, "Seed">;
export const Seed = {
  make(raw: number): Result<BrandError, Seed> {
    if (!Number.isInteger(raw)) return err(invalid(`seed not an integer: ${raw}`));
    if (raw < 0 || raw > 0xffffffff)
      return err(invalid(`seed out of 32-bit range: ${raw}`));
    return ok(raw as Seed);
  },
} as const;

/** Opaque Medusa cart id — never parsed, only carried. */
export type CartId = Brand<string, "CartId">;
export const CartId = {
  make(raw: string): Result<BrandError, CartId> {
    if (raw.length === 0) return err(invalid("cartId is empty"));
    return ok(raw as CartId);
  },
} as const;
