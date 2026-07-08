# parametric-tee-design

## ADDED Requirements

### Requirement: Deterministic parametric SVG generator
Tee graphics SHALL be produced by a pure kernel module (`src/kernel/design/`) that maps a design definition — statement text, a numeric seed, and topology parameters (e.g. line density, winding/knot factor, distortion amplitude) — to a standards-conformant SVG document string. The generator MUST be deterministic (same definition → byte-identical SVG), side-effect free, and built only on web standards (SVG + CSS); no proprietary design formats or runtime canvas dependency.

#### Scenario: Determinism
- **WHEN** the generator runs twice with the same design definition
- **THEN** it returns byte-identical SVG both times

#### Scenario: Parameters actually parameterize
- **WHEN** two definitions differ only in seed or one topology parameter
- **THEN** the resulting SVGs differ, while both remain valid SVG with the expected root viewBox

### Requirement: Seed manifests make every tee reproducible — the launch drop is exactly 12
Each product's artwork SHALL be defined by a committed seed manifest (`designs/<product-handle>.json`) containing the full design definition, and the launch drop SHALL consist of exactly 12 manifests with unique URL-safe handles and distinct seeds/topologies. The manifest is the single source of truth: on-site rendering, database seeding, and print export MUST all derive from it.

#### Scenario: Manifest round-trip
- **WHEN** a manifest is loaded and passed through the generator
- **THEN** the output matches the committed reference SVG snapshot for that handle

#### Scenario: The drop is complete
- **WHEN** the lesson test counts `designs/*.json`
- **THEN** exactly 12 manifests exist, every handle is unique, and every handle has a matching reference snapshot

### Requirement: On-site rendering is server-side inline SVG
Tee statement and drops pages SHALL render the parametric artwork as inline SVG produced in the server component from the product's manifest — zero client JavaScript, styled via design tokens (ink/paper), with an accessible title/description on the SVG root.

#### Scenario: Artwork without client JS
- **WHEN** a tee page is served with client JavaScript disabled
- **THEN** the parametric artwork is fully visible as inline SVG with its accessible name exposed

### Requirement: Print-ready export for POD
The build SHALL provide `npm run design -- <product-handle>` emitting, from the manifest, both the SVG and a print-resolution raster (PNG, ≥ 300 DPI at the POD provider's print-area dimensions, transparent background) under `designs/out/`, suitable for direct upload to the POD provider.

#### Scenario: Export dimensions
- **WHEN** the export runs for a manifest
- **THEN** the emitted PNG matches the configured print-area pixel dimensions and the SVG is byte-identical to the generator output

### Requirement: Visual preview verification via contact sheet
The build SHALL provide `npm run design -- --all` exporting all 12 designs and composing `designs/out/contact-sheet.png` — a labeled grid of every design — as the human visual sign-off artifact before launch. The e2e suite SHALL additionally screenshot the drops gallery rendering all 12 inline SVGs.

#### Scenario: Contact sheet covers the drop
- **WHEN** `npm run design -- --all` runs
- **THEN** `designs/out/` contains 12 print exports and a contact sheet laid out as a labeled grid of all 12 designs

#### Scenario: Gallery preview is asserted, not assumed
- **WHEN** the Playwright smoke runs against the fixture adapter
- **THEN** the drops page screenshot asserts 12 visible artworks
