# pod-fulfillment

## ADDED Requirements

### Requirement: Print-on-demand fulfillment via a thin Medusa integration
Every sellable tee SHALL be fulfilled by Printful, with global reach coming from its distributed print network routing each order to the facility nearest the buyer. The integration SHALL be exactly two pieces: a pure function `medusa/src/lib/printful/order.ts` mapping a placed Medusa order + variant metadata (Printful variant IDs, print-file references from `designs/out/`) to a Printful order payload, and a thin `order.placed` subscriber that calls it and posts to the Printful API. No fulfillment logic beyond this pair.

#### Scenario: Placed order maps to a Printful order
- **WHEN** the mapping function receives a fixture order whose variants all carry Printful metadata
- **THEN** it returns `Result.ok` with the expected Printful payload (recipient, variant IDs, print files) without performing I/O

#### Scenario: Unmapped variant is a typed error, not a crash
- **WHEN** an order contains a variant with missing or malformed Printful metadata
- **THEN** the mapping resolves to a typed error value, the subscriber logs it, and no partial Printful order is created

#### Scenario: Non-linked product is caught before launch
- **WHEN** the launch checklist audit runs against the store
- **THEN** every published variant in the drops collection carries complete Printful metadata

### Requirement: Store configuration is documented and verifiable
The repository SHALL contain `docs/pod-setup.md` describing the exact configuration: Printful API key and store setup, print-file upload from `designs/out/`, variant-metadata mapping convention, Medusa regions/shipping options for worldwide delivery, Stripe keys, the publishable-key sales channel, and deploy steps for both apps. A lesson test SHALL verify the document exists and covers each required section.

#### Scenario: Setup document completeness
- **WHEN** the lesson test parses `docs/pod-setup.md`
- **THEN** sections for Printful connection, variant mapping, worldwide shipping/regions, Stripe configuration, publishable-key channel, and deployment are all present
