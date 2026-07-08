# storefront-shell

## ADDED Requirements

### Requirement: RedwoodSDK app skeleton in strict TypeScript
The system SHALL be a RedwoodSDK (`rwsdk`) application targeting Cloudflare Workers, compiled under TypeScript `strict: true`, and the commands `npm run build` and `npm run typecheck` SHALL exit 0 with zero suppression directives (`@ts-ignore`, `@ts-expect-error`, `as any`) in `src/`.

#### Scenario: Clean build gate
- **WHEN** `npm run typecheck && npm run build` is executed on a fresh clone with dependencies installed
- **THEN** both commands exit 0

#### Scenario: Suppression directives are rejected
- **WHEN** the lesson test greps `src/` for `@ts-ignore`, `@ts-expect-error`, or `as any`
- **THEN** zero matches are found

### Requirement: Server-first, native interactivity
Pages SHALL render as React Server Components by default. Client components (`"use client"`) are permitted only where the spec demands live interactivity (R3F canvas island, the motion leaf, cart optimistic UI), and each one MUST carry a comment justifying why a native mechanism cannot do the job. Disclosure, dialog, and menu behavior SHALL use native HTML (`<details>`, `<dialog>`, popover attribute, forms posting to server functions) rather than scripted re-implementations.

#### Scenario: Client-component budget is audited
- **WHEN** the lesson test scans `src/` for `"use client"` directives
- **THEN** every match is in the allowlist of justified client components, and the allowlist has at most 5 entries

#### Scenario: Cart works before hydration
- **WHEN** a guest submits the add-to-cart form with client JS disabled
- **THEN** the server function processes the mutation and the re-rendered page reflects the new cart state

### Requirement: One storytelling mode per route
Every page SHALL declare exactly one storytelling mode from the closed set `statement | scroll | gallery` by rendering inside exactly one typed mode layout (`<StoryPage mode="...">`), and modes MUST NOT nest or overlap on a page.

#### Scenario: Page declares its mode
- **WHEN** a page component renders
- **THEN** it wraps its content in a single `StoryPage` with one `storyMode` value from the closed set, and only that mode's layout mounts

#### Scenario: Missing or duplicate mode is a type error
- **WHEN** a page omits the mode wrapper or nests a second `StoryPage`
- **THEN** typechecking (required singular prop) or the lesson's render assertion fails

### Requirement: View Transitions between routes
Page-to-page navigation SHALL use cross-document view transitions declared in CSS (`@view-transition { navigation: auto; }`) — no JavaScript navigation layer — with stable `view-transition-name`s for the page title and primary artwork and `view-transition-name: none` on WebGL canvases, and SHALL fall back to instant navigation where unsupported.

#### Scenario: Supported browser navigates
- **WHEN** a user follows a link between two pages in a browser supporting cross-document view transitions
- **THEN** the transition runs from CSS alone and the title/artwork elements carry stable `view-transition-name`s

#### Scenario: Unsupported browser navigates
- **WHEN** the same navigation occurs where `document.startViewTransition` is undefined
- **THEN** navigation completes normally with no errors and no transition

### Requirement: Reduced-motion is honored globally
The system SHALL disable view transitions and all non-essential animation when `prefers-reduced-motion: reduce` is set; content and commerce remain fully functional.

#### Scenario: Reduced-motion user browses and buys
- **WHEN** `prefers-reduced-motion: reduce` is active
- **THEN** no view transition runs, animated reveals render in their final state, and the full purchase flow remains operable
