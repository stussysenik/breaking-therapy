# guest-checkout

## ADDED Requirements

### Requirement: Guest-only commerce, zero auth surface
The storefront SHALL contain no authentication, account, login, or permission code paths. Medusa's customer auth endpoints (`/store/customers` registration/login) MUST NOT be called, and OAuth routes and password fields MUST NOT exist anywhere in the codebase. The cart is identified solely by the Medusa cart ID persisted as a branded `CartId` in a first-party HTTP-only cookie.

#### Scenario: Auth surface audit
- **WHEN** the lesson test greps `src/` for `login`, `logout`, `authenticate`, `password`, `customer` and scans for `/store/customers` auth calls
- **THEN** zero matches are found in application code

#### Scenario: Cart survives a revisit
- **WHEN** a guest adds a tee, closes the tab, and returns within cookie lifetime
- **THEN** the same cart (same cart ID and lines) is restored

### Requirement: Cart lifecycle via the commerce port
The system SHALL implement cart create / line add / line update / line remove as RedwoodSDK server functions in `src/app/functions/` calling the Medusa Store API cart endpoints through the `CommercePort` (cookie persistence via the session adapter), invoked by plain HTML form posts. Cart creation SHALL bind the region that determines currency and pricing. Every port method SHALL return `Result<CommerceError, _>`; failures are values, never thrown. The cart client component MAY layer optimistic UI on top, reconciling to the API response.

#### Scenario: First add creates the cart
- **WHEN** a guest with no cart adds a variant
- **THEN** a cart is created with that line, quantity 1, and the cart badge updates without a full page reload

#### Scenario: API rejects a mutation
- **WHEN** a line mutation resolves to `CommerceError.UserError` (e.g. variant out of stock)
- **THEN** optimistic state rolls back and the error message is rendered near the cart line

### Requirement: Checkout is an explicit typed state machine
Checkout SHALL proceed in-app through native form posts — email + shipping address, then shipping-option selection from the port's listed options — modeled as a `CheckoutState` ADT (`Browsing → Addressed → ShippingChosen → PaymentPending → Completed`) whose transitions are exhaustively matched; illegal transitions are unrepresentable in the type system.

#### Scenario: Steps advance only in order
- **WHEN** a transition function receives a state/event pair outside the machine (e.g. choosing shipping before an address exists)
- **THEN** it resolves to a typed error value and the state does not change

#### Scenario: Empty cart cannot check out
- **WHEN** the cart has zero lines
- **THEN** the checkout entry action is disabled and no checkout state is created

### Requirement: Payment via Medusa Stripe provider; card data never touches the app
Payment SHALL use Medusa's Stripe payment provider: a server function initiates the payment collection/session, and the allowlisted `<PaymentStep>` client component mounts Stripe's Payment Element with the session's client secret. On confirmation the server completes the cart into a Medusa order. The application MUST NOT render card input fields or collect, transmit, or store payment credentials — card data exists only inside Stripe's iframes (SAQ A). After the order-confirmation statement there is no in-app order history.

#### Scenario: Guest pays
- **WHEN** a guest with a chosen shipping option reaches the payment step and Stripe confirms the Payment Element
- **THEN** the server completes the cart, a Medusa order exists, and the guest sees the confirmation statement

#### Scenario: No app-owned card fields
- **WHEN** the lesson test scans `src/` markup for card number/expiry/CVC inputs
- **THEN** zero matches are found — the only payment surface is the mounted Payment Element

#### Scenario: Payment step without JavaScript
- **WHEN** a guest reaches the payment step with JS disabled
- **THEN** the page renders the explanatory statement (payment requires scripts) and every prior step remains completable via form posts

### Requirement: Money is always backend-derived
All displayed prices and totals SHALL come from Medusa cart/product amount fields (amount + currency code) formatted by the single shared `Money.format` companion function (`Intl.NumberFormat` on the currency code). The client MUST NOT compute totals by arithmetic on line prices.

#### Scenario: Totals come from the API
- **WHEN** the cart summary renders subtotal and total
- **THEN** the values equal the cart's total fields from the latest Store API response
