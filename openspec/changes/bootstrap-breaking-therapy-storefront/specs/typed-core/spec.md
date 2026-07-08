# typed-core

## ADDED Requirements

### Requirement: Domain models are ADTs with exhaustive matching
Domain concepts with variants (storytelling mode, checkout state, commerce errors) SHALL be modeled as discriminated unions (`kind`-tagged) — the TypeScript rendering of Scala sealed traits. Every `switch`/match over such a union SHALL terminate in an `assertNever` default so that adding a variant fails typecheck at every match site.

#### Scenario: Adding a variant breaks every match site
- **WHEN** a new variant is added to a `kind`-tagged union and any match is left unhandled
- **THEN** `npm run typecheck` exits non-zero at each unhandled match site

#### Scenario: Match audit
- **WHEN** the lesson test statically scans `src/` for switches over `kind`-tagged unions
- **THEN** every one carries an `assertNever` default branch

### Requirement: Errors are values — Result at every fallible boundary
The codebase SHALL provide a minimal hand-rolled `Result<E, A>` in `src/kernel/core/` (constructors `ok`/`err`; combinators `map`, `flatMap`, `match`). Public kernel, port, and adapter functions MUST NOT throw: adapters catch SDK/network exceptions at the boundary and translate them into typed error ADTs (e.g. `CommerceError = NotFound | Unavailable | UserError`). `assertNever` is the sole permitted throw site (unreachable-by-construction). FP frameworks (fp-ts, Effect) MUST NOT be introduced.

#### Scenario: No throw in the domain
- **WHEN** the lesson test scans `src/` for `throw` statements
- **THEN** the only match is inside `kernel/core`'s `assertNever`

#### Scenario: Boundary translation
- **WHEN** an adapter's underlying SDK call rejects or throws
- **THEN** the adapter resolves to `Result.err` with a typed `CommerceError`, and callers handle it by matching, not by try/catch

### Requirement: Branded types with smart constructors
Domain values with invariants (`Handle`, `Seed`, `CartId`, `Money`) SHALL be branded types — the TypeScript rendering of Scala opaque types — constructible only through smart constructors that validate input and return `Result`. Raw `string`/`number` values MUST NOT flow into port or domain function signatures where a branded type exists.

#### Scenario: Invalid input is unrepresentable downstream
- **WHEN** a smart constructor receives input violating the invariant (e.g. an empty handle)
- **THEN** it returns a typed error value without throwing, and no branded value is produced

### Requirement: Immutable data, companion modules, composition over inheritance
Domain models SHALL declare every field `readonly` (arrays as `ReadonlyArray`); state transitions return new values. Behavior lives in same-named companion `const` modules of pure functions (`Cart.subtotal`, `Money.format`) — no methods on data, the TypeScript rendering of Scala companion objects. `class` declarations and inheritance MUST NOT appear in `src/` (framework classes stay inside `medusa/`); polymorphism is achieved through interfaces and function composition.

#### Scenario: Immutability and class audit
- **WHEN** the lesson test scans `src/`
- **THEN** exported domain models use `readonly`/`ReadonlyArray` throughout and zero `class` declarations exist

### Requirement: Onion layering — a pure kernel with imports pointing only inward
The storefront SHALL be structured as concentric layers: `src/kernel/` (L0 — pure functions and data, no I/O, no framework, no SDK, no ambient time/randomness), `src/ports/` (L1 — interfaces expressed in kernel types), `src/adapters/` (L2 — effectful implementations; the only layer permitted to import SDKs), and `src/app/` + `worker.tsx` (L3 — framework shell). Imports MUST point inward only; the kernel imports nothing outside itself. The Medusa backend workspace follows the same discipline in miniature (pure Printful mapping vs. thin subscriber shell).

#### Scenario: Kernel purity audit
- **WHEN** the lesson test scans `src/kernel/**` imports and identifiers
- **THEN** every import resolves within `src/kernel/` and no `fetch`, `Date.now`, or `Math.random` usage exists

#### Scenario: Import direction audit
- **WHEN** the lesson test builds the import graph across `kernel/`, `ports/`, `adapters/`, `app/`
- **THEN** no module imports from a layer outside its own ring (kernel→kernel only; ports→kernel; adapters→ports/kernel; app→any layer but not SDKs)

### Requirement: Ports and adapters — dependency inversion at every external system
Every external system SHALL sit behind a port interface owned by the domain (`CommercePort` for Medusa), implemented by adapters: a production adapter wrapping the SDK and a fixture adapter replaying committed JSON (Adapter and Strategy patterns; injection is a plain function argument — no DI container). Pages and server functions depend only on the port; SDK imports are quarantined to their adapter directory.

#### Scenario: Fixture adapter substitutes in lessons
- **WHEN** a lesson renders a page or runs a server function with the fixture adapter
- **THEN** behavior is fully exercised with no network and no SDK import loaded

#### Scenario: SDK import quarantine
- **WHEN** the lesson test scans `src/` imports
- **THEN** `@medusajs/js-sdk` appears only under `src/adapters/medusa/`
