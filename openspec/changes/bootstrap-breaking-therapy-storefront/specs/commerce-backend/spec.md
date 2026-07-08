# commerce-backend

## ADDED Requirements

### Requirement: Self-hosted Medusa v2 application
The repository SHALL contain a Medusa v2 application in `medusa/` (Postgres-backed, version pinned in lockstep with the storefront's `@medusajs/js-sdk` and `@medusajs/types`) that owns products, regions/currencies, carts, payments, and order state. The storefront reaches it exclusively through the Store API with a publishable API key scoped to the storefront's sales channel.

#### Scenario: Backend builds and migrates
- **WHEN** `npm run build` and `npx medusa db:migrate` run in `medusa/` against a configured Postgres
- **THEN** both exit 0

#### Scenario: Version lockstep
- **WHEN** the lesson test compares the Medusa version in `medusa/package.json` with the storefront's `@medusajs/js-sdk`/`@medusajs/types` versions
- **THEN** they share the same minor version

### Requirement: Stripe is the only payment provider
The Medusa app SHALL configure `@medusajs/payment-stripe` as its sole payment provider, enabled for every region the store sells in. No other payment provider (including manual/system payment in production config) is registered.

#### Scenario: Provider configuration
- **WHEN** `medusa-config.ts` is inspected
- **THEN** the Stripe provider is registered with keys sourced from environment variables, and no card data path exists outside Stripe

### Requirement: Deterministic seed for the launch drop of 12
The Medusa app SHALL provide a seed script that idempotently creates the launch state: regions/currencies for the sold markets, shipping options, the sales channel and its publishable key, and exactly the 12 drop products — one per `designs/<handle>.json` manifest, with size variants and Printful metadata on every variant. Manifest ↔ seed handle parity is lesson-verified, so the catalog, the artwork, and the print files can never drift apart.

#### Scenario: Seed produces a sellable store
- **WHEN** the seed script runs against a migrated database
- **THEN** the Store API returns 12 products with priced variants, and every product handle has a matching `designs/<handle>.json` manifest and print export

#### Scenario: Seed is idempotent
- **WHEN** the seed script runs twice
- **THEN** the second run completes without duplicating products, regions, or keys
