// Fixture CommercePort — a pure, in-memory implementation over an injected
// catalog. Carts live in a Map; ids come from a deterministic counter (no
// Math.random / Date.now), so tests are reproducible. Totals are repriced from
// line totals on every mutation — this adapter *is* the backend deriving money.
import { type Result, ok, err } from "@kernel/core/result";
import { CartId } from "@kernel/core/brand";
import { Money, CommerceError } from "@kernel/model";
import type { Cart, CartLine, Product, Variant } from "@kernel/model";
import type { AddLineInput, CommercePort, CommerceResult } from "@ports/commerce";

export const makeFixtureCommerce = (catalog: ReadonlyArray<Product>): CommercePort => {
  const carts = new Map<string, Cart>();
  let counter = 0;
  const nextId = (prefix: string): string => `${prefix}_${(++counter).toString(36)}`;

  const findProduct = (handle: string): Product | undefined =>
    catalog.find((p) => p.handle === handle);

  const findVariant = (
    variantId: string,
  ): { readonly product: Product; readonly variant: Variant } | undefined => {
    for (const product of catalog) {
      const variant = product.variants.find((v) => v.id === variantId);
      if (variant) return { product, variant };
    }
    return undefined;
  };

  /** Recompute subtotal/total from lines, persist, and return the new cart. */
  const reprice = (
    id: CartId,
    currencyCode: string,
    lines: ReadonlyArray<CartLine>,
  ): Result<CommerceError, Cart> => {
    const subtotal = Money.sum(lines.map((l) => l.lineTotal), currencyCode);
    if (subtotal.kind === "err") return err(CommerceError.unavailable(subtotal.error.reason));
    const cart: Cart = {
      id,
      currencyCode,
      lines,
      subtotal: subtotal.value,
      total: subtotal.value,
    };
    carts.set(id, cart);
    return ok(cart);
  };

  return {
    listProducts(): CommerceResult<ReadonlyArray<Product>> {
      return Promise.resolve(ok(catalog));
    },

    getProduct(handle): CommerceResult<Product> {
      const product = findProduct(handle);
      return Promise.resolve(product ? ok(product) : err(CommerceError.notFound(handle)));
    },

    createCart(currencyCode): CommerceResult<Cart> {
      const id = CartId.make(nextId("cart"));
      if (id.kind === "err") return Promise.resolve(err(CommerceError.unavailable(id.error.reason)));
      const zero = Money.zero(currencyCode);
      if (zero.kind === "err")
        return Promise.resolve(err(CommerceError.userError(zero.error.reason)));
      const cart: Cart = {
        id: id.value,
        currencyCode,
        lines: [],
        subtotal: zero.value,
        total: zero.value,
      };
      carts.set(id.value, cart);
      return Promise.resolve(ok(cart));
    },

    getCart(id): CommerceResult<Cart> {
      const cart = carts.get(id);
      return Promise.resolve(cart ? ok(cart) : err(CommerceError.notFound(id)));
    },

    addLine(id, line: AddLineInput): CommerceResult<Cart> {
      const cart = carts.get(id);
      if (!cart) return Promise.resolve(err(CommerceError.notFound(id)));
      const found = findVariant(line.variantId);
      if (!found)
        return Promise.resolve(err(CommerceError.userError(`unknown variant: ${line.variantId}`)));
      if (!found.variant.available)
        return Promise.resolve(err(CommerceError.userError(`variant unavailable: ${line.variantId}`)));
      if (!Number.isInteger(line.quantity) || line.quantity < 1)
        return Promise.resolve(err(CommerceError.userError(`bad quantity: ${line.quantity}`)));

      const existing = cart.lines.find((l) => l.variantId === line.variantId);
      const quantity = (existing?.quantity ?? 0) + line.quantity;
      const lineTotal = Money.times(found.variant.price, quantity);
      if (lineTotal.kind === "err")
        return Promise.resolve(err(CommerceError.unavailable(lineTotal.error.reason)));

      const nextLine: CartLine = {
        id: existing?.id ?? nextId("line"),
        variantId: line.variantId,
        title: found.product.title,
        size: found.variant.size,
        quantity,
        unitPrice: found.variant.price,
        lineTotal: lineTotal.value,
      };
      const lines = existing
        ? cart.lines.map((l) => (l.id === existing.id ? nextLine : l))
        : [...cart.lines, nextLine];
      return Promise.resolve(reprice(cart.id, cart.currencyCode, lines));
    },

    updateLine(id, lineId, quantity): CommerceResult<Cart> {
      const cart = carts.get(id);
      if (!cart) return Promise.resolve(err(CommerceError.notFound(id)));
      if (!Number.isInteger(quantity) || quantity < 0)
        return Promise.resolve(err(CommerceError.userError(`bad quantity: ${quantity}`)));
      const target = cart.lines.find((l) => l.id === lineId);
      if (!target) return Promise.resolve(err(CommerceError.notFound(lineId)));
      if (quantity === 0)
        return Promise.resolve(
          reprice(cart.id, cart.currencyCode, cart.lines.filter((l) => l.id !== lineId)),
        );
      const lineTotal = Money.times(target.unitPrice, quantity);
      if (lineTotal.kind === "err")
        return Promise.resolve(err(CommerceError.unavailable(lineTotal.error.reason)));
      const lines = cart.lines.map((l) =>
        l.id === lineId ? { ...l, quantity, lineTotal: lineTotal.value } : l,
      );
      return Promise.resolve(reprice(cart.id, cart.currencyCode, lines));
    },

    removeLine(id, lineId): CommerceResult<Cart> {
      const cart = carts.get(id);
      if (!cart) return Promise.resolve(err(CommerceError.notFound(id)));
      if (!cart.lines.some((l) => l.id === lineId))
        return Promise.resolve(err(CommerceError.notFound(lineId)));
      return Promise.resolve(
        reprice(cart.id, cart.currencyCode, cart.lines.filter((l) => l.id !== lineId)),
      );
    },
  };
};
