# catalog

## ADDED Requirements

### Requirement: Drops collection page
The system SHALL render the tee catalog from the Medusa Store API as a "drop": a single collection queried server-side in the page's server component through the `CommercePort`, showing each product's statement title, price (locale-formatted from the region's currency via `Money.format`), and primary artwork. The page SHALL use the `gallery` storytelling mode.

#### Scenario: Collection loads
- **WHEN** the drops page's server-side query runs through the commerce port
- **THEN** it returns `Result.ok` with typed domain products (readonly ADTs mapped from `@medusajs/types`, no `any`) carrying handle, title, artwork reference, and price

#### Scenario: Empty drop
- **WHEN** the collection has zero available products
- **THEN** the page renders the brand's "nothing to break yet" statement instead of an empty grid

### Requirement: Product statement page
Each tee SHALL have a route (`/tees/:handle`) presenting one product as a full-page typographic statement (`statement` storytelling mode): the mental-health message as calligraphic SDF display type (WebGL layer over semantic HTML), product artwork, size variant selection, and a single add-to-cart action.

#### Scenario: Product renders with variants
- **WHEN** a buyer opens a tee page with multiple size variants
- **THEN** all available sizes are selectable, unavailable sizes are disabled (not hidden), and the selected variant drives the add-to-cart line

#### Scenario: Unknown handle
- **WHEN** the route loads a handle the commerce port resolves to `CommerceError.NotFound`
- **THEN** the server responds 404 with the shell's not-found statement page — no exception is thrown anywhere on the path

### Requirement: Catalog data flows through the commerce port
Catalog retrieval SHALL reach Medusa only through the `CommercePort` interface. The Medusa adapter (`src/adapters/medusa/`) owns all `@medusajs/js-sdk` calls and maps Store API responses into kernel ADTs with pure, I/O-free mapping functions, so lesson tests exercise mapping with fixture JSON and pages with the fixture adapter — no network.

#### Scenario: Mapping is pure
- **WHEN** the mapping function receives a recorded Medusa Store API fixture
- **THEN** it returns the app's readonly product model without performing I/O

#### Scenario: SDK is quarantined to the adapter
- **WHEN** the lesson test scans `src/` imports
- **THEN** `@medusajs/js-sdk` is imported only inside `src/adapters/medusa/`
