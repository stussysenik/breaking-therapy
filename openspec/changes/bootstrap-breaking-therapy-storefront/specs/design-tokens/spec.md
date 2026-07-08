# design-tokens

## ADDED Requirements

### Requirement: StyleX is the single styling source of truth
All component styling SHALL be authored with StyleX (`@stylexjs/stylex`) against a central token file (`src/design/tokens.stylex.ts`) defining type scale, ink/paper palette, spacing, and motion (durations, easings). Ad-hoc CSS files, inline `style` objects for static styling, and other CSS-in-JS libraries MUST NOT be introduced.

#### Scenario: Component consumes tokens
- **WHEN** a component needs a color, size, duration, or easing
- **THEN** it references an exported token via `stylex.defineVars`/`stylex.create`, not a hard-coded literal

#### Scenario: Foreign styling systems are rejected
- **WHEN** the lesson test scans `src/` imports for other styling libraries (styled-components, emotion, tailwind, unocss, tachyons, sass)
- **THEN** zero matches are found

### Requirement: Paper-light aesthetic with Tachyons-era structural rhythm
The token system SHALL encode the brand's visual language — pgLang minimalism on an early-utility-era (Tachyons/early-UnoCSS) structural system — as tokens, not utility classes: a light `paper` ground with near-black `ink` (light theme only for v1), a `hairline` 1px rule token as the only permitted border/ornament weight, a powers-of-two spacing scale, and a small tracked-uppercase label style. Utility-CSS frameworks themselves remain banned; the era's design language arrives exclusively through these tokens.

#### Scenario: Aesthetic tokens exist and hold
- **WHEN** the lesson test inspects the token exports
- **THEN** `paper` is a light value, `ink` is a dark value, a `hairline` (1px) token and a powers-of-two spacing scale are exported, and components reference them rather than literal colors/widths

#### Scenario: Hairline is the only rule weight
- **WHEN** the lesson test scans `src/` StyleX declarations for border widths
- **THEN** every border width resolves to the `hairline` token

### Requirement: Base UI is the only component library
Composed interactive surfaces (cart dialog, select, read-only status views) SHALL use Base UI (`@base-ui-components/react`) headless primitives styled exclusively with StyleX tokens — and only where a native HTML element cannot meet the requirement. Styled/opinionated component kits (MUI, Chakra, shadcn/tailwind-based kits) MUST NOT be introduced.

#### Scenario: Component-library audit
- **WHEN** the lesson test scans `src/` imports for component libraries
- **THEN** the only component-library package found is `@base-ui-components/react`

### Requirement: Animations are GPU-bound
All animations and transitions — CSS and Motion alike — SHALL animate only compositor-friendly properties: `transform`, `opacity`, `filter`, and `clip-path`. Animating layout-inducing properties (`width`, `height`, `top`, `left`, `margin`, `padding`, `font-size`) is prohibited outside Motion's FLIP-based `layout`/`layoutId` animations. Motion durations and easings SHALL resolve to tokens seeded from `docs/design-philosophy.json`, never literals.

#### Scenario: Motion token audit passes
- **WHEN** the lesson test statically scans StyleX keyframes, transition declarations, and Motion `transition` props in `src/`
- **THEN** every animated property is one of `transform`, `opacity`, `filter`, `clip-path` (or a FLIP `layout` prop), and every duration/easing references a token

### Requirement: Motion (motion.dev) is the only animation library, budgeted
JS animation SHALL come exclusively from the `motion` package, confined to the `components/motion/` client leaf: `motion/mini` `animate` for micro-interactions, `LazyMotion strict` + `m` components with async-loaded `domAnimation` features, `domMax` only in trees genuinely using `layout`/`layoutId`/drag, and `scroll()` (ScrollTimeline-backed) for scroll-linked effects. GSAP, Lenis/Locomotive, `framer-motion`, `framer-motion-3d`, and scroll-jacking of any kind MUST NOT be introduced.

#### Scenario: Animation-library audit
- **WHEN** the lesson test scans `src/` imports and `package.json` dependencies
- **THEN** the only animation package is `motion`, `LazyMotion` is used with `strict`, and no banned library appears

#### Scenario: Full-bundle motion import is rejected
- **WHEN** the lesson test scans `src/` for `motion.` component usage imported from `"motion/react"` outside the allowlisted motion leaf
- **THEN** zero matches are found (components consume `m` via LazyMotion or the mini `animate`)

### Requirement: Typographic scale expresses the brand
The token system SHALL define a display scale for statement typography (minimum five steps, fluid via `clamp()`) and a calligraphic display font-family token, paired with a readable text face for body copy meeting WCAG AA contrast on the ink/paper palette.

#### Scenario: Contrast is verifiable
- **WHEN** the lesson test computes contrast of body-text ink on paper background tokens
- **THEN** the ratio is ≥ 4.5:1
