// Cookie-backed SessionPort. The cart id lives in a first-party, HTTP-only cookie
// so client JS can never read or forge it (SAQ-A hygiene; no token in the DOM).
// The HTTP details sit behind a tiny CookieJar seam the worker fills from the
// request/response, keeping this adapter runtime-agnostic and unit-testable.
import { CartId } from "@kernel/core/brand";
import type { SessionPort } from "@ports/session";

/** Attributes applied to the Set-Cookie write; the jar renders them to a header. */
export interface CookieAttributes {
  readonly httpOnly: boolean;
  readonly secure: boolean;
  readonly sameSite: "lax" | "strict" | "none";
  readonly path: string;
  readonly maxAge: number; // seconds; 0 clears
}

/** The minimal cookie surface a host runtime must provide (request in, response out). */
export interface CookieJar {
  get(name: string): string | undefined;
  set(name: string, value: string, attrs: CookieAttributes): void;
  delete(name: string): void;
}

export const CART_COOKIE = "bt_cart";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

const attrs = (maxAge: number): CookieAttributes => ({
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge,
});

export const makeCookieSession = (jar: CookieJar): SessionPort => ({
  getCartId(): CartId | undefined {
    const raw = jar.get(CART_COOKIE);
    if (!raw) return undefined;
    const id = CartId.make(raw);
    return id.kind === "ok" ? id.value : undefined; // a malformed cookie is simply no cart
  },
  setCartId(id: CartId): void {
    jar.set(CART_COOKIE, id, attrs(THIRTY_DAYS));
  },
  clear(): void {
    jar.delete(CART_COOKIE);
  },
});
