# webgl-layer

## ADDED Requirements

### Requirement: Semantic text first, WebGL as enhancement
Every WebGL-rendered headline SHALL be backed by real semantic HTML text (correct heading element, selectable, exposed to the accessibility tree). The canvas SHALL be `aria-hidden` decoration layered over (or replacing the visual of) that text, and the HTML text SHALL remain visible whenever WebGL is unavailable.

#### Scenario: WebGL unavailable
- **WHEN** the page renders in an environment without a usable WebGL2 context (or with `prefers-reduced-motion: reduce` and data-saver active)
- **THEN** the semantic HTML headline is fully visible and styled via the design tokens, with no broken canvas artifacts, and the R3F island never mounts

#### Scenario: Screen reader reads the headline
- **WHEN** the accessibility tree is inspected on a page with a WebGL headline
- **THEN** the heading text is present exactly once and the canvas is not exposed

### Requirement: One persistent demand-driven canvas
The storefront SHALL mount at most one R3F `<Canvas>` (`@react-three/fiber` v9), configured `frameloop="demand"` with `dpr` clamped to `[1, 2]`, persisted across route changes and excluded from view transitions (`view-transition-name: none`); additional viewports compose via drei `<View>` scissoring. Every mutation originating outside React MUST schedule a frame via `invalidate()`; `setState` inside `useFrame` is prohibited.

#### Scenario: Canvas count audit
- **WHEN** the lesson test scans `src/` for `<Canvas` mounts
- **THEN** exactly one exists, inside the persistent island component, with `frameloop="demand"` in its props

#### Scenario: Idle scene costs nothing
- **WHEN** no interaction, motion-value change, or prop change occurs
- **THEN** no frames render (the demand frameloop idles)

### Requirement: The 3D island never blocks LCP
The R3F island (three + fiber + drei code) SHALL load as a lazily imported client chunk, mounted only on viewport intersection or pointer intent, over a server-rendered poster/statement that is a complete design in itself. Display type inside the scene SHALL use drei/troika SDF `<Text>` (runtime SDF generation, worker layout — no build-time atlas), exposing stroke-weight and edge-softness (ink-bleed) material controls only — layout is static per page.

#### Scenario: Initial HTML is complete without the island
- **WHEN** the page is server-rendered and client JS never loads
- **THEN** the canvas slot contains the styled poster/statement content and the route is fully usable

#### Scenario: Renderer degrades without crashing
- **WHEN** context creation, shader compilation, or texture upload fails at runtime
- **THEN** the island unmounts cleanly and the semantic HTML text remains as the visible headline

### Requirement: Motion values bridge into the scene
Scene animation SHALL be driven by Motion (motion.dev) MotionValues (`useSpring`, `scroll()`) read imperatively inside `useFrame` and written to uniforms/transforms, with a `change` subscription calling `invalidate()` so the demand frameloop schedules frames. `framer-motion-3d` MUST NOT be used (deprecated February 2025, incompatible with React 19 / fiber v9).

#### Scenario: Banned 3D-motion package audit
- **WHEN** the lesson test scans dependencies and imports
- **THEN** `framer-motion-3d` and `framer-motion` appear nowhere; the only animation package present is `motion`
