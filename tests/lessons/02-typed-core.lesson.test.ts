/**
 * @concept The kernel's primitives: Result<E,A> as errors-are-values, branded
 *   types with smart constructors so invalid values are unrepresentable, and
 *   assertNever as the single sanctioned throw site.
 * @why Scala idioms in native TS: no exceptions crossing the domain, no raw
 *   strings masquerading as Handles/Seeds/CartIds. Failures are typed data the
 *   caller must match on, which is what makes the checkout flow total.
 * @done Result obeys functor/monad-ish laws on known cases; smart constructors
 *   return err (never throw) on invalid input; assertNever throws only when
 *   reached with a value the type system believed impossible.
 */
import { describe, expect, it } from "vitest";
import { Result, ok, err } from "@kernel/core/result";
import { assertNever } from "@kernel/core/assert";
import { Handle, Seed, CartId } from "@kernel/core/brand";

describe("Result", () => {
  it("constructs ok/err with discriminated kind", () => {
    expect(ok(1)).toEqual({ kind: "ok", value: 1 });
    expect(err("boom")).toEqual({ kind: "err", error: "boom" });
  });

  it("map transforms ok, passes err through", () => {
    expect(Result.map(ok(2), (n) => n + 1)).toEqual(ok(3));
    expect(Result.map(err<string, number>("e"), (n) => n + 1)).toEqual(err("e"));
  });

  it("flatMap chains ok, short-circuits on err", () => {
    const half = (n: number): Result<string, number> =>
      n % 2 === 0 ? ok(n / 2) : err("odd");
    expect(Result.flatMap(ok(8), half)).toEqual(ok(4));
    expect(Result.flatMap(ok(7), half)).toEqual(err("odd"));
    expect(Result.flatMap(err<string, number>("pre"), half)).toEqual(err("pre"));
  });

  it("match is exhaustive over both arms", () => {
    const render = (r: Result<string, number>) =>
      Result.match(r, { ok: (v) => `v${v}`, err: (e) => `e${e}` });
    expect(render(ok(5))).toBe("v5");
    expect(render(err("x"))).toBe("ex");
  });
});

describe("smart constructors reject invalid input as values (never throw)", () => {
  it("Handle: non-empty, url-safe lowercase kebab", () => {
    expect(Handle.make("void-topology").kind).toBe("ok");
    expect(Handle.make("").kind).toBe("err");
    expect(Handle.make("Not Safe!").kind).toBe("err");
    // the branded value round-trips to its raw string
    const h = Handle.make("abc");
    if (h.kind === "ok") expect(String(h.value)).toBe("abc");
  });

  it("Seed: non-negative 32-bit integer", () => {
    expect(Seed.make(0).kind).toBe("ok");
    expect(Seed.make(4294967295).kind).toBe("ok");
    expect(Seed.make(-1).kind).toBe("err");
    expect(Seed.make(1.5).kind).toBe("err");
    expect(Seed.make(Number.NaN).kind).toBe("err");
  });

  it("CartId: non-empty opaque string", () => {
    expect(CartId.make("cart_123").kind).toBe("ok");
    expect(CartId.make("").kind).toBe("err");
  });

  it("no smart constructor throws on bad input", () => {
    expect(() => Handle.make("")).not.toThrow();
    expect(() => Seed.make(-9)).not.toThrow();
    expect(() => CartId.make("")).not.toThrow();
  });
});

describe("assertNever", () => {
  it("throws only when reached with a supposedly-impossible value", () => {
    // Simulate a reached-by-mistake default arm.
    expect(() => assertNever("ghost" as never)).toThrow();
  });

  it("enables exhaustive matching (compiles => every arm handled)", () => {
    type Shape = { kind: "a" } | { kind: "b" };
    const area = (s: Shape): number => {
      switch (s.kind) {
        case "a":
          return 1;
        case "b":
          return 2;
        default:
          return assertNever(s);
      }
    };
    expect(area({ kind: "a" })).toBe(1);
    expect(area({ kind: "b" })).toBe(2);
  });
});
