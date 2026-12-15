# Cardspace launch readiness

This branch prepares the existing Cardspace application for review. It does not enable live issuing or move funds.

## Workstreams

1. **Website** — repair the Render static-site build contract: the current service uses `yarn` and publishes `Build`; the root build script now creates that directory from `cardspace-website-draft.html`. Business contact placeholders and privacy/terms content still require verified details and legal review.
2. **Lithic issuing** — retain the existing Lithic adapter and sandbox-first configuration. Customer card issuance still requires Lithic program approval, provider-approved account-holder verification, and per-customer issuer account tokens. Do not set production flags until written approval.
3. **Backend** — keep Node/Express and MongoDB Atlas. Verify environment secrets in Render, keep credentials server-side, and complete webhook event reconciliation, MFA, password recovery, email verification, audit logging, and operational monitoring before launch.
4. **Customer dashboard** — use Cardspace navy/blue/mint branding and show customer-owned cards, card controls, and read-only funding activity. Provider tokens must never be exposed to browser responses.
5. **Launch preparation** — run Sandbox tests, verify Render build and health, obtain provider approvals, review legal disclosures and security, and only then plan production cutover.

## Plaid + Lithic ACH

Plaid Link is not yet implemented in this branch. The required flow is: create a Link token for the authenticated customer; launch Link; exchange the returned public token server-side; create a Plaid processor token for Lithic; then pass that token through the exact Lithic-supported external-bank-account flow approved for Cardspace. Plaid Link alone does not transfer money. Confirm the Plaid Dashboard Lithic integration and Link use case, and confirm with Lithic whether externally verified accounts are enabled for the program.

References:
- https://plaid.com/docs/auth/partnerships/lithic/
- https://docs.lithic.com/docs/external-accounts-api

## Current launch blockers

- Registered legal entity name, monitored business email, business phone, and approved business address are still placeholders on the public site.
- Privacy policy, terms, customer disclosures, and issuer-approved marketing materials need review.
- Plaid Link integration and end-to-end Sandbox testing are not complete.
- Lithic program approval and the approved cardholder onboarding/token-provisioning workflow must be confirmed.
- Webhook receipt is currently verified and deduplicated, but event-specific customer/card/balance/transaction reconciliation remains incomplete.
- Mastercard/Visa network access and Google Wallet provisioning require separate issuer/program and wallet enablement; none is implied by this branch.

## Deployment

The Render static-site service is configured to build with `yarn` and publish `Build`. The Node backend is a separate service rooted at `virtual-card-platform` with `yarn start`. Deploy and validate each separately. Do not deploy production credentials or enable live flags as part of routine Sandbox testing.
