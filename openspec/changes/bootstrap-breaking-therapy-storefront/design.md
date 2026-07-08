# Design: bootstrap-breaking-therapy-storefront

## Context

Greenfield repo. The implementer is an AI agent (Claude Opus 4.8) working task-by-task against pre-written lesson tests. The brand direction is pgLang-adjacent: sparse, art-first, one statement per page, typography *is* the interface — carried by a light "paper" theme with hairline rules and a Tachyons-era structural rhythm. Commerce must be real (money moves through Stripe via Medusa) but invisible as machinery — no accounts, no writable dashboards, no friction. Architecture directive: least interactive, native as much as we can — server-first rendering, native HTML behavior over scripted widgets, client JS as a scarce budgeted resource. Code directive: an onion — a pure functional kernel at the center, effects pushed outward layer by layer, imports pointing only inward.

## Goals / Non-Goals

**Goals:**
- A deployable RedwoodSDK storefront (Cloudflare Workers) backed by a self-hosted Medusa v2 backend, where a guest can browse a drop, open a tee statement page, and pay via Stripe Payment Element — with client JS limited to a small audited allowlist.
- An onion architecture: `kernel/` (pure, zero external imports) → `ports/` (interfaces) → `adapters/` (effectful implementations) → `app/` (framework shell), with the import direction lesson-enforced.
- A launch-ready one-shot: 12 parametric designs seeded end-to-end (manifests ↔ database ↔ print files, all verified, visually previewable), so launch is credentials + deploy — nothing else.
- Calligraphic SDF display typography and statement 3D as the visual signature — one persistent R3F canvas, layered as progressive enhancement over complete semantic HTML.
- Motion that never leaves the compositor: CSS + Motion (motion.dev), animated properties restricted to transform/opacity/filter/clip-path; page-to-page storytelling via the View Transitions API. The motion/visual language (durations, easings, morphing vocabulary, budgets) lives in `docs/design-philosophy.json`.
- Every task verifiable red→green by lesson tests.

**Non-Goals:**
- Storefront auth of any kind (accounts, login, permissions) — permanently excluded from this change, not deferred inside it.
- In-app admin/management UI of any kind — Medusa ships its own authenticated Admin dashboard on the backend; this repo writes zero admin code and the storefront's design budget goes entirely to the buyer-facing surface.
- App-owned card inputs — Stripe Elements iframes own card data end-to-end.
- CMS, i18n, analytics, custom admin tooling, FP frameworks, utility-CSS frameworks.

## Architecture Overview

The storefront is an onion. Imports point inward only; the kernel imports nothing outside itself.

```
src/
  worker.tsx                      # L3 shell: defineApp — routes, 404 statement, headers
  design/tokens.stylex.ts         # single token source (type, color, space, motion, hairline)
  kernel/                         # L0 — pure functional kernel: imports NOTHING outside kernel/
    core/                         #   Result<E, A>, assertNever, Brand + smart constructors
    model/                        #   domain ADTs: Product, Variant, Cart, Money, CommerceError (readonly)
    checkout/                     #   CheckoutState machine — pure transition functions
    design/                       #   parametric tee generator (definition -> SVG string, fixed-structure paths for native d-morphs)
  ports/                          # L1 — interfaces callers depend on: CommercePort
  adapters/                       # L2 — effectful implementations of ports
    medusa/                       #   @medusajs/js-sdk Store API -> Result-mapped kernel models
    fixture/                      #   committed JSON replays (lessons, e2e)
    session/                      #   CartId <-> first-party HTTP-only cookie
  app/                            # L3 — framework shell (RSC pages, server functions, client islands)
    pages/                        #   Home (statement), Drops (gallery), Tee (statement), Cart, Checkout
    functions/                    #   cart + checkout server functions (form posts -> ports)
    components/story/             #   <StoryPage mode=...> — Statement / Scroll / Gallery layouts
    components/webgl/             #   <SceneCanvas> persistent lazy R3F island ("use client") + <DisplayHeadline> semantic heading over troika SDF <Text>
    components/motion/            #   the single motion leaf ("use client"): LazyMotion strict + m primitives, mini animate, MotionValue->invalidate bridge
    components/payment/           #   <PaymentStep> Stripe Payment Element ("use client", allowlisted)
medusa/                           # commerce backend workspace — its own mini-onion
  src/lib/printful/order.ts       #   kernel: placed order -> Printful payload (pure, Result-returning)
  src/subscribers/order-placed.ts #   shell: thin I/O wrapper posting to the Printful API
designs/                          # exactly 12 seed manifests (<handle>.json) + reference SVG snapshots
designs/out/                      # print exports (SVG + ≥300 DPI PNG) + contact-sheet.png (all 12)
scripts/design.mjs                # manifest -> SVG + print-DPI PNG; --all also emits the contact sheet
docs/design-philosophy.json       # the studied design language: tokens' upstream source of truth
tests/lessons/                    # NN-topic.lesson.test.ts (teacher-authored)
tests/fixtures/                   # recorded Medusa Store API JSON
docs/pod-setup.md                 # Printful + Medusa configuration + credentials-only launch checklist
```

Data flow: server-component page → `CommercePort` (Medusa adapter wrapping `@medusajs/js-sdk` Store API calls with the publishable key) → `Result`-mapped kernel ADTs → story-mode layout → StyleX-styled components. Cart mutations are plain HTML form posts to server functions in `app/functions/`; the Medusa cart ID lives in a first-party HTTP-only cookie (session adapter). Checkout is in-app: native forms for email/address/shipping option driving the kernel's `CheckoutState` machine, then the allowlisted Stripe Payment Element client component confirms payment against the Medusa payment session and the server completes the cart into an order. Client components are a budgeted allowlist (≤5, each with a written justification): the R3F canvas island, the single motion leaf (`components/motion/`), cart optimistic UI, and the Payment Element mount; everything else is server-rendered with native HTML interactivity (`<details>`, `<dialog>`, popover, forms).

## Decisions

1. **Medusa v2 (self-hosted) over Shopify; RedwoodSDK over Hydrogen.** Medusa is an open-source TypeScript commerce backend we fully own: no SaaS fees or checkout lock-in, first-class typed SDK (`@medusajs/js-sdk` + `@medusajs/types` — no GraphQL codegen step), and a module system whose DI/ports philosophy matches the onion this repo enforces. Medusa also ships its own authenticated Admin dashboard (products, orders, pricing) as part of the backend — which is why this repo contains zero admin/management UI: all design effort is spent on the buyer-facing storefront. The trade-off is accepted operational surface: we run a Node process + Postgres and own a PCI-minimized checkout instead of redirecting to a hosted one. RedwoodSDK's React Server Components on Cloudflare Workers keep server-first the default and client JS opt-in. Scaffold: `npx create-rwsdk` (storefront) + `npx create-medusa-app` (backend workspace in `medusa/`).

1a. **Native interactivity budget.** Client components are an audited allowlist of at most 5 (`"use client"` scan is a lesson test): R3F canvas island, the motion leaf, cart optimistic UI, Stripe Payment Element mount. Disclosure/dialog/menu behavior uses native `<details>`, `<dialog>`, and the popover attribute; browsing and cart mutation work with JS disabled because every mutation is a form post to a server function. The payment step is the one deliberate exception: Stripe's Payment Element requires JS — with JS disabled the checkout page renders a statement explaining payment needs scripts, and everything before it still works. Composed surfaces that genuinely exceed native elements use Base UI headless primitives styled with StyleX tokens — the only component library permitted.

1b. **Onion kernel: Scala idioms translated to native TypeScript, layered outward.** The layers and their rules, each mechanically enforced by a lesson:
   - *L0 `kernel/`* — pure functions and data only; imports nothing outside `kernel/`; no I/O, no framework, no SDK, no `Date.now`/`Math.random` (the design generator uses its seeded PRNG). This is where all the value lives: domain models, the tee generator, glyph layout, the checkout state machine.
   - *L1 `ports/`* — interfaces expressed in kernel types (`CommercePort`); may import only `kernel/`.
   - *L2 `adapters/`* — the only layer that may import SDKs (`@medusajs/js-sdk` quarantined to `adapters/medusa/`); catches exceptions at the boundary and translates them into kernel error ADTs.
   - *L3 `app/` + `worker.tsx`* — thin framework shell; wires ports to pages/server functions; may import anything except SDKs directly.
   - *Idioms inside the kernel:* ADTs as `kind`-tagged discriminated unions with `assertNever` exhaustiveness (sealed traits); hand-rolled `Result<E, A>` with `map`/`flatMap`/`match` — public kernel/port functions never `throw`; branded types + smart constructors (`Handle`, `Seed`, `CartId`, `Money`) so invalid values are unrepresentable (opaque types); companion `const` modules (`Cart.subtotal`, `Money.format`) — data inert and `readonly`, behavior adjacent (companion objects); composition over inheritance — zero `class` in `src/`.
   - *OOP where it earns its weight:* dependency inversion is the load-bearing pattern (ports & adapters = Adapter + Strategy), injected as plain function arguments — no DI container.
   - *Rejected:* fp-ts / Effect (dependency weight and dialect cost vs. ~60 LOC of hand-rolled primitives); class hierarchies (Medusa's own framework classes stay inside `medusa/`).

2. **No storefront auth, ever — and therefore no writable in-app surfaces.** A lesson test permanently greps auth surface out of `src/` so it cannot enter via copy-paste, and bans calls to Medusa's `/store/customers` auth endpoints. Provisioning (products, drops, print files, pricing) happens in Medusa Admin and the Printful dashboard — systems that already have auth. Any in-app dashboard surface (e.g. drop status) is read-only, server-rendered from public Store API data.

3. **StyleX with static tokens; the aesthetic is a token vocabulary, not a utility framework.** The look is pgLang minimalism carried by early-utility-era (Tachyons/early-UnoCSS) structural rhythm, and the two compose because they operate at different levels: pgLang dictates content posture (one statement per page, art-first, ruthless whitespace), Tachyons-era dictates the measurable system underneath (light paper ground, near-black ink, 1px hairline rules as the only ornament, a powers-of-two spacing scale, small tracked-uppercase labels). Both are encoded in `tokens.stylex.ts` — palette (`paper`/`ink`, light theme only for v1), `hairline` border token, spacing steps, type scale, motion durations/easings — so the vibe is auditable, not vibes. Utility-class frameworks themselves (Tailwind, UnoCSS, Tachyons) stay banned: we take the era's design language, not its class soup; StyleX remains the single styling source. Token values (palette, durations, easings) are seeded from `docs/design-philosophy.json` — the studied synthesis of stussysenik.com, pentagram.com, and the Kowalski/Rauno canon — and a lesson asserts the tokens match it. A lesson test statically scans keyframes/transitions/motion props and fails on any animated property outside `transform | opacity | filter | clip-path`. **Constraint (explicit): Motion (motion.dev) is the only JS animation library, confined to the `components/motion/` leaf with budgeted imports — `motion/mini` `animate` (2.3 kB) for micro-interactions, `LazyMotion strict` + `m` with async `domAnimation` for component animation, `domMax` only where `layout`/`layoutId` is genuinely used, `scroll()` (ScrollTimeline-backed) for scroll-linked effects. GSAP, Lenis, `framer-motion`, `framer-motion-3d` (deprecated Feb 2025), and scroll-jacking are lesson-banned. Structural/ambient motion stays CSS-native; Motion earns its place only for interruptible interactions and morphing: shared-element `layoutId`, clip-path/border-radius morphs, and native SVG `d` morphs — the parametric generator emits fixed-command-structure paths by construction so any two designs morph natively, no flubber. One storytelling mode per route, enforced by a typed route handle — modes never overlap on a page.**

4. **WebGL layer: one persistent R3F canvas, demand-driven, off the LCP path, HTML text always real.**
   - *Stack:* `three` (WebGL renderer — `three/webgpu` deliberately skipped for 2026) + `@react-three/fiber` v9 (the React 19 release) + selective drei imports. Display type is drei/troika SDF `<Text>` (worker-based layout, runtime SDF — no build-time atlas pipeline), which gets us the MSDF calligraphic signature with uniforms for stroke weight/ink-bleed via material props.
   - *One canvas:* a single `<SceneCanvas>` mounted once in a persistent client layout — `frameloop="demand"`, `dpr={[1,2]}`, `gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}`, `performance={{ min: 0.5 }}`, `<AdaptiveDpr>` + `<PerformanceMonitor>` driving a quality factor, `<Preload all />` after first paint. Multiple viewports use drei `<View>` scissoring; multiple `<Canvas>` elements are lesson-banned (context caps, zero sharing).
   - *Loading:* the island (~200–250 kB gz all-in) is `React.lazy`-mounted on IntersectionObserver entry or pointer intent over a server-rendered poster/statement — 3D never blocks LCP. GLTF assets (if any) are draco/meshopt-compressed with self-hosted, prefetched decoders.
   - *Motion bridge:* `framer-motion-3d` is dead — the pattern is MotionValues created in DOM-land (`useSpring`, `scroll()`) read via `.get()` inside `useFrame` and written to uniforms/transforms, with `.on("change", invalidate)` so a demand frameloop still schedules frames. Zero `setState` in `useFrame`; scratch vectors hoisted; variants toggle `visible`, never mount/unmount meshes.
   - *Progressive enhancement / fallback (explicit):* no WebGL2, GL failure, `prefers-reduced-motion` + data-saver → the island never mounts or unmounts cleanly; the semantic HTML headline *is* the design's baseline rendering, not an error state. The canvas is `aria-hidden` decoration; the accessibility tree never contains it; it carries `view-transition-name: none` and lives outside the transitioned subtree.
   - *Alternative considered:* hand-rolled MSDF atlas + quad renderer (previous revision of this design) — superseded by direction to build on three.js/R3F; troika's runtime SDF removes the atlas build step, and the scene graph is now load-bearing for the statement 3D elements, not dead weight.

4a. **Twelve parametric tees, verified end-to-end and eyeballable.** A design is data: `{ statement, seed, topology: { density, winding, distortion } }` in a committed manifest per product handle — exactly 12 for the launch drop. `kernel/design/` maps definition → SVG string with a seeded PRNG (mulberry32-style, no `Math.random`) so output is byte-deterministic and snapshot-testable. The same 12 manifests drive four verified consumers: inline server-rendered SVG on tee/drops pages (zero client JS), reference snapshots in lessons, `scripts/design.mjs` print export (SVG → ≥300 DPI transparent PNG at the Printful print-area size via `sharp`/`resvg` — never in the browser), and `scripts/design.mjs --all` which additionally composes `designs/out/contact-sheet.png` — a single grid image of all 12 designs for human visual sign-off before launch. Handle parity is a lesson: every manifest has a matching seeded product, print export, and snapshot; count is exactly 12. A Playwright visual pass screenshots the drops gallery rendering all 12 inline. Web standards only: SVG is the format, CSS custom properties carry ink/paper tokens. No prior-art constraint: a machine-wide search confirmed no previous attempt exists, so the generator's parameter vocabulary is defined fresh here. Alternative — canvas/WebGL generative art — rejected: not print-exportable losslessly, needs client JS, breaks the native-first budget.

5. **Cross-document View Transitions, pure CSS.** Navigation is MPA-style (server-rendered pages); `@view-transition { navigation: auto; }` plus stable `view-transition-name`s on title + artwork give page-to-page storytelling with zero JavaScript. No polyfill — unsupported browsers get instant navigation. **Accessibility (explicit): `prefers-reduced-motion: reduce` disables view transitions and decorative animation globally; all reveals have a final-state rendering; commerce is fully operable with motion off. Body copy meets WCAG AA (≥ 4.5:1) on the ink/paper palette.**

6. **Payments = Medusa Stripe provider + Payment Element; the app never sees card data.** Cart lifecycle via Store API calls behind `CommercePort` (server functions in `app/functions/`, cart ID in an HTTP-only cookie). Checkout steps (email, shipping address, shipping option) are native form posts driving the kernel's `CheckoutState` machine. Payment: the server initiates a Medusa payment collection/session (Stripe provider), the allowlisted client component mounts Stripe's Payment Element with the session's client secret, Stripe confirms, and the server completes the cart into an order. Card data exists only inside Stripe's iframes — SAQ A scope. Alternatives — Stripe-hosted Checkout redirect (rejected: bypasses Medusa's payment/order lifecycle, splitting order state across two systems); custom card form via Stripe API (rejected: expands PCI scope for zero benefit).

7. **POD = one subscriber, one pure function.** Printful fulfills every tee; global reach comes from its distributed print network routing each order to the facility nearest the buyer. Integration is deliberately thin and follows the same onion: `medusa/src/lib/printful/order.ts` is a *pure* kernel function mapping a placed Medusa order + variant metadata (Printful variant IDs, print-file URLs from `designs/out/`) to a Printful order payload — lesson-tested with fixtures, no network. The `order.placed` subscriber is a ~20-line I/O shell that calls it and posts to the Printful API. Alternative — a full Medusa fulfillment module provider — rejected for v1: more surface than a single-provider label needs; the subscriber can graduate to a provider later without touching the pure mapping.

8. **Teacher→student lessons as the task protocol.** Lessons live in `tests/lessons/NN-topic.lesson.test.ts`, are written *before* implementation (many are authored in this change's early tasks), and open with `@concept/@why/@done` doc comments. Lesson 00 is the meta-lesson that audits the convention itself (naming, no `.skip`, doc-comment tags, banned-import scans). Tasks below map 1:1 to lessons; the gate is always: lesson red → implement → lesson green → full suite + typecheck green.

9. **Launch is credentials-only, by construction.** The finished repo runs its entire flow against the fixture adapter (unit lessons + Playwright), and the seed script materializes the identical 12-product catalog into any Medusa database. Going live is therefore exactly: fill `medusa/.env` (`DATABASE_URL`, `STRIPE_API_KEY`, `PRINTFUL_API_KEY`), fill storefront `.env` (`MEDUSA_BACKEND_URL`, `MEDUSA_PUBLISHABLE_KEY`, `PUBLIC_STRIPE_KEY`), run migrate + seed, deploy both apps, eyeball `contact-sheet.png`, upload print files per the checklist. No code edits, no manual product entry, no dashboard clicking beyond Printful print-file upload. `docs/pod-setup.md` states this as a numbered checklist and the lesson verifies the checklist exists.

## Risks / Trade-offs

- [Self-hosting Medusa adds ops surface (Node host, Postgres, migrations)] → accepted deliberately in exchange for ownership; smallest viable deploy (one Node instance + managed Postgres), Medusa version pinned, migrations run via `npx medusa db:migrate` in the deploy step.
- [Payment step requires client JS, breaking the pure form-post story] → contained: it is one allowlisted component at the last step; browse/cart/address all work JS-free; the JS-disabled path renders an explanatory statement rather than a broken form.
- [`@medusajs/js-sdk` / `@medusajs/types` drift against the backend version] → storefront and backend pin the same Medusa minor version in lockstep; lessons run against committed fixtures, so drift surfaces as typecheck/lesson failures, not runtime ones.
- [Printful API/variant-ID drift or unmapped variants] → the pure mapping function returns `Result` and an unmapped variant is a typed error surfaced in logs + a launch-checklist audit (every published variant must carry Printful metadata) in `docs/pod-setup.md`.
- [12 generated designs may not all be visually strong] → the contact sheet exists precisely for pre-launch human sign-off; swapping a weak design is editing one manifest's seed/parameters and re-running export + seed — data, not code.
- [Calligraphic font licensing may not permit WebGL/SDF embedding] → choose an OFL-licensed calligraphic face for v1; brand face can swap in later since troika is font-agnostic.
- [three + fiber + drei is a ~200–250 kB gz island] → contained by construction: lazy chunk behind IntersectionObserver/pointer intent over a server-rendered poster, immutable-cached; commerce-critical routes stay within the ≤100 kB gz shell budget from `docs/design-philosophy.json`.
- [SDF quality degrades on very ornate glyphs at small sizes] → SDF is display-only; body text is always native HTML; troika `sdfGlyphSize` tuned and verified visually per drop.
- [Motion features chunk (`domMax`) creeping onto every route] → LazyMotion `strict` + the lesson's import scan keep `domMax` confined to trees that use `layout`/`layoutId`.
- [View Transitions API coverage gaps (Firefox)] → feature-detected; the site is fully usable without it. No polyfill by design.
- [`document.startViewTransition` + WebGL canvas snapshotting can jank] → canvases get `view-transition-name: none`; only title/artwork elements participate.
- [No accounts means no in-app order history] → accepted deliberately; Medusa order-confirmation emails cover it. Listed as a non-goal, not a gap.
- [RedwoodSDK is young; RSC idioms shift between releases] → pin the rwsdk version; all business logic lives in the pure kernel behind ports with lesson coverage, so a framework bump touches only the thin L3 shell.
- [StyleX static-scan lesson can be evaded with computed values] → scan covers both `stylex.keyframes` objects and raw `transition*` declarations; code review rule backs it.
- [Onion rules could ossify into ceremony] → kernel primitives are capped (~60 LOC in `kernel/core/`); any addition needs a lesson proving a concrete failure it prevents.

## Migration Plan

Greenfield — no migration. Two deploy targets: the storefront to Cloudflare Workers (`npm run release` → wrangler) and the Medusa app to a Node host with managed Postgres. Launch = the credentials-only checklist in `docs/pod-setup.md` (decision 9): env files for both apps, `npx medusa db:migrate && npm run seed`, deploy, visual sign-off on `contact-sheet.png`, print-file upload to Printful.

## Open Questions

- Printful vs Printify — Printful's API is first-class and assumed by the subscriber design; switching means only the pure mapping function and doc change.
- Medusa hosting (Railway vs Fly vs VPS) — config-time; affects `docs/pod-setup.md` deploy section only.
- Final calligraphic typeface for the brand (v1 proceeds with an OFL face).
- Region/currency list for worldwide selling (Medusa region seed data, config-time, pre-launch).
- The 12 launch statements (manifest `statement` fields) — content decision; placeholder statements ship in manifests and swap by editing JSON.
