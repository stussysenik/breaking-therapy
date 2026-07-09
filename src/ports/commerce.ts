// CommercePort — the interface every page and server function depends on, spoken
// entirely in kernel ADTs. Adapters (fixture, Medusa) implement it; callers never
// import an SDK. Every method is async and returns Result<CommerceError, _>, so a
// failure is a value at the call site, never an exception crossing the layer.
import type { Result } from "@kernel/core/result";
import type { CartId, Handle } from "@kernel/core/brand";
import type { Cart, CommerceError, Product } from "@kernel/model";

export type CommerceResult<A> = Promise<Result<CommerceError, A>>;

export interface AddLineInput {
  readonly variantId: string;
  readonly quantity: number;
}

export interface CommercePort {
  listProducts(): CommerceResult<ReadonlyArray<Product>>;
  getProduct(handle: Handle): CommerceResult<Product>;
  createCart(currencyCode: string): CommerceResult<Cart>;
  getCart(id: CartId): CommerceResult<Cart>;
  addLine(id: CartId, line: AddLineInput): CommerceResult<Cart>;
  updateLine(id: CartId, lineId: string, quantity: number): CommerceResult<Cart>;
  removeLine(id: CartId, lineId: string): CommerceResult<Cart>;
}
