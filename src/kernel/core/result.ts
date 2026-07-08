// Result<E, A> — errors are values. Hand-rolled (Scala's Either / fp-ts Result
// without the dependency). Public kernel/port functions return this; they never
// throw. `kind` tags make it a discriminated union callers must match on.

export type Ok<A> = { readonly kind: "ok"; readonly value: A };
export type Err<E> = { readonly kind: "err"; readonly error: E };
export type Result<E, A> = Ok<A> | Err<E>;

export const ok = <A, E = never>(value: A): Result<E, A> => ({ kind: "ok", value });
export const err = <E, A = never>(error: E): Result<E, A> => ({ kind: "err", error });

export const isOk = <E, A>(r: Result<E, A>): r is Ok<A> => r.kind === "ok";
export const isErr = <E, A>(r: Result<E, A>): r is Err<E> => r.kind === "err";

export const Result = {
  ok,
  err,
  isOk,
  isErr,

  map: <E, A, B>(r: Result<E, A>, f: (a: A) => B): Result<E, B> =>
    r.kind === "ok" ? ok(f(r.value)) : r,

  mapErr: <E, A, F>(r: Result<E, A>, f: (e: E) => F): Result<F, A> =>
    r.kind === "err" ? err(f(r.error)) : r,

  flatMap: <E, A, B>(r: Result<E, A>, f: (a: A) => Result<E, B>): Result<E, B> =>
    r.kind === "ok" ? f(r.value) : r,

  match: <E, A, R>(
    r: Result<E, A>,
    arms: { readonly ok: (a: A) => R; readonly err: (e: E) => R },
  ): R => (r.kind === "ok" ? arms.ok(r.value) : arms.err(r.error)),

  /** Unwrap with a fallback — the only sanctioned way to leave Result-land. */
  getOr: <E, A>(r: Result<E, A>, fallback: A): A =>
    r.kind === "ok" ? r.value : fallback,

  /** Collect an array of Results into a Result of array (first err wins). */
  all: <E, A>(rs: ReadonlyArray<Result<E, A>>): Result<E, ReadonlyArray<A>> => {
    const out: A[] = [];
    for (const r of rs) {
      if (r.kind === "err") return r;
      out.push(r.value);
    }
    return ok(out);
  },
} as const;
