# Proposal: bootstrap-breaking-therapy-storefront

## Why

breaking-therapy needs a v1 storefront that sells mental-health-awareness tees the way pgLang publishes work: one bold typographic statement per page, no clutter, no accounts — a visitor lands, feels the message, buys a shirt as a guest, leaves. Nothing exists yet (greenfield); this change bootstraps the entire sellable experience.

## What Changes

- Scaffold a RedwoodSDK (Cloudflare Workers + React Server Components) storefront in TypeScript strict mode with Vitest + Playwright wired in. Server-first by default: pages render on the server, client JS is the exception, and interactivity prefers native HTML (`<details>`, `<dialog>`, popover, form posts) over scripted widgets.
- Stand up a self-hosted MedusaJS v2 commerce backend (Node + Postgres) in `medusa/` — products, regions, carts, payments, fulfillment — and connect the storefront to its Store API via `@medusajs/js-sdk`, called only from server functions with a publishable API key.
- Structure the storefront as an onion around a pure kernel, with Scala-inspired idioms in native TypeScript: `src/kernel/` (pure — domain ADTs with exhaustive matching, `Result<E, A>` instead of thrown exceptions, branded types with smart constructors, `readonly` immutability, the tee generator, glyph layout, the checkout state machine) → `src/ports/` (interfaces, e.g. `CommercePort`) → `src/adapters/` (Medusa, fixture, session — the only layer that touches SDKs) → `src/app/` (framework shell). Imports point inward only, lesson-enforced. Composition over inheritance; no fp-ts/Effect dependency (hand-rolled minimal primitives).
- Introduce a StyleX design-token system as the single styling source of truth, encoding the brand aesthetic as tokens: light paper/ink palette, 1px `hairline` rules as the only ornament, Tachyons-era powers-of-two spacing, fluid display type scale, motion durations/easings — utility-CSS frameworks stay banned; the era's design language arrives via tokens. Base UI headless primitives (styled by those tokens) for composed surfaces like the cart dialog.
- Add a WebGL 3D layer built on three.js via React Three Fiber (`@react-three/fiber` v9 + selective drei): one persistent, lazily-mounted `frameloop="demand"` canvas hosting calligraphic SDF display type (drei/troika `<Text>`) and statement 3D elements — progressively enhanced over always-present semantic HTML text, never on the LCP path.
- Establish the storytelling shell: exactly one narrative mode per route, a two-tier motion system — compositor-bound CSS for ambient/structural motion, plus Motion (motion.dev) for interruptible interactions and morphing (shared-element `layoutId`, clip-path morphs, native SVG `d` morphs between parametric designs whose paths share command structure by construction) — all animated properties restricted to transform/opacity/filter/clip-path, and cross-document View Transitions API for page-to-page continuity. The full motion/visual language is codified in `docs/design-philosophy.json`, distilled from teardowns of stussysenik.com and pentagram.com plus the Emil Kowalski / Devouring Details / Rauno Freiberg design-engineering canon.
- Seed the label with a parametric t-shirt design system built on web standards: a pure, deterministic generator (seed + parameters → SVG) producing the topology-inspired statement graphics, rendered inline (server-side, zero client JS) on tee pages and exported print-ready for POD. The launch drop is exactly 12 committed manifests, verified end-to-end (manifest ↔ seeded product ↔ print export) and eyeballable via a generated contact sheet of all 12. No previous attempt exists on this machine (searched all repos and backups) — this is a fresh design.
- Build the tee catalog from the Medusa Store API: drop-style collection page and per-product statement pages, mapped into the typed domain model through the commerce port.
- Implement fully functional guest payments: Medusa cart lifecycle (create/add/update/remove lines) via server functions, then an in-app checkout of native forms (email, address, shipping option) finishing with Stripe's Payment Element (Medusa Stripe payment provider). **Card data lives only in Stripe's iframes — the app never sees, transmits, or stores card credentials (SAQ A scope).**
- Wire print-on-demand fulfillment as a thin Medusa integration: an `order.placed` subscriber maps paid orders to Printful API orders using print files from `designs/out/`; `docs/pod-setup.md` documents the Printful/variant configuration so any purchased tee prints and ships from the region closest to the buyer.
- Codify teacher→student unit-based testing: every implementation task is driven by pre-written failing "lesson" tests with intent comments; the implementing agent turns them green.
- Make launch credentials-only: the finished repo proves the whole flow against fixture data (unit lessons + Playwright, including a visual pass on the 12-design gallery), and the idempotent seed materializes the identical catalog into any Medusa database — going live is env files for both apps, migrate + seed, deploy, contact-sheet sign-off, Printful print-file upload. No admin UI is built here: Medusa ships its own authenticated Admin dashboard; every design hour in this repo goes to the buyer-facing storefront.

## Capabilities

### New Capabilities
- `storefront-shell`: RedwoodSDK app skeleton, routing, server-first/native-interactivity rule, one-storytelling-mode-per-page rule, View Transitions between routes, global a11y/reduced-motion behavior.
- `typed-core`: The onion architecture and its Scala-inspired idioms — pure `kernel/` → `ports/` → `adapters/` → `app/` with imports pointing inward only; ADTs with exhaustive matching, `Result` at fallible boundaries (no `throw` outside `assertNever`), branded types + smart constructors, readonly immutability, SDK quarantine to adapters — with lesson tests enforcing each rule mechanically.
- `design-tokens`: StyleX token system — light paper/ink palette (warm oklch near-neutrals), hairline rules, Tachyons-era spacing scale, typography scale, motion durations/easings seeded from `docs/design-philosophy.json` — the compositor-property animation constraint (transform/opacity/filter/clip-path), the motion-library allowlist (Motion only, budgeted imports), and Base UI as the only permitted component library (headless, token-styled).
- `webgl-layer`: R3F persistent demand-frameloop canvas — lazy island loading behind a server-rendered poster, drei/troika SDF calligraphic display type, MotionValue→`invalidate()` bridge, semantic-HTML fallback, capability/reduced-motion detection.
- `parametric-tee-design`: Deterministic seed-driven SVG design generator for tee graphics (topology-inspired, typographic), the 12-manifest launch drop, on-site inline rendering, print-ready export, and contact-sheet visual verification.
- `commerce-backend`: The Medusa v2 application — Postgres-backed, regions/currencies for sold markets, Stripe payment provider, publishable-key-scoped sales channel, and a deterministic idempotent seed with manifest ↔ product parity for the 12-tee drop.
- `catalog`: Product and collection retrieval/presentation from the Medusa Store API through the commerce port (drops, tee statement pages).
- `guest-checkout`: Cart lifecycle (create, add/update/remove lines, optimistic UI), in-app checkout steps as native forms, and Stripe Payment Element payment via the Medusa Stripe provider. Guest-only.
- `pod-fulfillment`: The Printful integration contract — order.placed subscriber, pure order-mapping function, print-file/variant configuration — for print-on-demand production/shipping anywhere in the world.
- `lesson-testing`: The teacher→student testing convention itself — lesson-test format, red→green workflow, and verification commands the implementer must obey.

### Modified Capabilities
<!-- none — greenfield; openspec/specs/ is empty -->

## Impact

- New repo contents: RedwoodSDK storefront under `/data/breaking-therapy` (src/kernel/, src/ports/, src/adapters/, src/app/, tests/, stylex config, R3F canvas island, wrangler config, docs/design-philosophy.json), the 12-manifest `designs/` drop, plus the Medusa backend workspace under `medusa/` (config, seed script, Printful subscriber).
- External dependencies: Cloudflare Workers (storefront deploy target), a Node host + managed Postgres for Medusa (Railway/Fly/VPS), `rwsdk`, `@medusajs/medusa` + `@medusajs/js-sdk` + `@medusajs/types` (versions pinned in lockstep), `@medusajs/payment-stripe`, `@stripe/stripe-js` + `@stripe/react-stripe-js` (Payment Element), a Printful API key, `@stylexjs/stylex`, `@base-ui-components/react`, `three` + `@react-three/fiber` v9 + `@react-three/drei` (selective imports, lazy island), `motion` (motion.dev — imported via `motion/react` / `motion/mini` / LazyMotion), a build-time SVG rasterizer for print export (`sharp` or `@resvg/resvg-js`), Vitest, Playwright.
- Payments: Stripe owns card data end-to-end via Payment Element iframes; the app orchestrates payment sessions through Medusa but never touches card credentials (SAQ A).
- Explicitly out: any auth surface. No customer accounts, no login, no in-app admin UI, no permission model. Medusa Admin runs backend-side (already authenticated) for provisioning only.

## Non-goals

- Authentication, customer accounts, login, session-based permissions of any kind in the storefront (hard exclusion — guest checkout only). Medusa's customer-account endpoints are never called.
- App-owned card inputs: no card number/expiry/CVC field is ever rendered by our code — Stripe Elements iframes own all card data.
- Custom fulfillment automation beyond the single documented order.placed → Printful subscriber.
- Writable in-app dashboards or provisioning UI: with storefront auth excluded, any write surface would be publicly writable. Provisioning (products, drops, print files) lives in Medusa Admin + the Printful dashboard; in-app "dashboard" surfaces are read-only.
- CMS/content pipeline, localization, and post-purchase account features (order history requires accounts — excluded; Medusa's order-confirmation email covers it).
- Scroll-jacking and smooth-scroll wrappers (Lenis/Locomotive), GSAP, `framer-motion` and `framer-motion-3d` (deprecated Feb 2025 — superseded by `motion`), and any animation of non-compositor properties. Motion (motion.dev) is the single permitted animation library, used within the bundle budgets in `docs/design-philosophy.json`.
- FP frameworks (fp-ts, Effect) and class hierarchies — the typed core is hand-rolled minimal primitives plus native language features.
