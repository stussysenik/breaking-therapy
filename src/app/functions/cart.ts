// Cart lifecycle as RedwoodSDK server functions. These run on the server ("use
// server" at the worker boundary, added in bootstrap); here they are a pure
// factory over two ports — CommercePort (the backend) and SessionPort (the cart
// cookie) — so the whole lifecycle is testable without the Cloudflare runtime,
// exactly like the route table. Nothing throws: every action resolves to a
// Result<CommerceError, Cart> the page renders, and the cookie is written only
// when a cart is first created. Plain HTML form posts enter through `submit`.
import { type Result, ok, err } from "@kernel/core/result";
import { assertNever } from "@kernel/core/assert";
import { CommerceError } from "@kernel/model";
import type { Cart } from "@kernel/model";
import type { AddLineInput, CommercePort, CommerceResult } from "@ports/commerce";
import type { SessionPort } from "@ports/session";

export interface CartDeps {
  readonly commerce: CommercePort;
  readonly session: SessionPort;
  /** Currency for the region a freshly created cart binds to. */
  readonly currencyCode: string;
}

/** The intents a cart form post can carry — parsed once, matched exhaustively. */
export type CartCommand =
  | { readonly intent: "add"; readonly variantId: string; readonly quantity: number }
  | { readonly intent: "update"; readonly lineId: string; readonly quantity: number }
  | { readonly intent: "remove"; readonly lineId: string };

export interface CartActions {
  /** The current cart, or `undefined` when the guest has none yet. */
  current(): Promise<Result<CommerceError, Cart | undefined>>;
  add(line: AddLineInput): CommerceResult<Cart>;
  update(lineId: string, quantity: number): CommerceResult<Cart>;
  remove(lineId: string): CommerceResult<Cart>;
  /** Form-post entry: parse the intent and run it (creating a cart if needed). */
  submit(form: FormData): CommerceResult<Cart>;
}

const field = (form: FormData, name: string): string => {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
};

/** Parse a positive integer quantity; a blank quantity for `add` defaults to 1. */
const parseQty = (raw: string, fallback: number): Result<CommerceError, number> => {
  if (raw === "") return ok(fallback);
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) return err(CommerceError.userError(`bad quantity: ${raw}`));
  return ok(n);
};

/** FormData → typed CartCommand; a malformed post is a UserError value, not a throw.
 *  Intent is arbitrary text off the wire, so this branches (not a typed switch). */
export const parseCartCommand = (form: FormData): Result<CommerceError, CartCommand> => {
  const intent = field(form, "intent");
  if (intent === "add") {
    const variantId = field(form, "variantId");
    if (variantId === "") return err(CommerceError.userError("missing variantId"));
    const qty = parseQty(field(form, "quantity"), 1);
    if (qty.kind === "err") return qty;
    return ok({ intent: "add", variantId, quantity: qty.value });
  }
  if (intent === "update") {
    const lineId = field(form, "lineId");
    if (lineId === "") return err(CommerceError.userError("missing lineId"));
    const qty = parseQty(field(form, "quantity"), 0);
    if (qty.kind === "err") return qty;
    return ok({ intent: "update", lineId, quantity: qty.value });
  }
  if (intent === "remove") {
    const lineId = field(form, "lineId");
    if (lineId === "") return err(CommerceError.userError("missing lineId"));
    return ok({ intent: "remove", lineId });
  }
  return err(CommerceError.userError(`unknown cart intent: ${intent || "(none)"}`));
};

export const makeCartActions = (deps: CartDeps): CartActions => {
  const { commerce, session, currencyCode } = deps;

  /** Read the cart id, or mint a cart and remember it — the first-add path. */
  const ensureCartId = async (): CommerceResult<Cart["id"]> => {
    const existing = session.getCartId();
    if (existing) return ok(existing);
    const created = await commerce.createCart(currencyCode);
    if (created.kind === "err") return created;
    session.setCartId(created.value.id);
    return ok(created.value.id);
  };

  const actions: CartActions = {
    async current() {
      const id = session.getCartId();
      if (!id) return ok(undefined);
      return commerce.getCart(id);
    },

    async add(line) {
      const id = await ensureCartId();
      if (id.kind === "err") return id;
      return commerce.addLine(id.value, line);
    },

    async update(lineId, quantity) {
      const id = session.getCartId();
      if (!id) return err(CommerceError.notFound("cart"));
      return commerce.updateLine(id, lineId, quantity);
    },

    async remove(lineId) {
      const id = session.getCartId();
      if (!id) return err(CommerceError.notFound("cart"));
      return commerce.removeLine(id, lineId);
    },

    async submit(form) {
      const cmd = parseCartCommand(form);
      if (cmd.kind === "err") return cmd;
      switch (cmd.value.intent) {
        case "add":
          return actions.add({ variantId: cmd.value.variantId, quantity: cmd.value.quantity });
        case "update":
          return actions.update(cmd.value.lineId, cmd.value.quantity);
        case "remove":
          return actions.remove(cmd.value.lineId);
        default:
          return assertNever(cmd.value);
      }
    },
  };
  return actions;
};
