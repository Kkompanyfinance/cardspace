# Cardspace — Lithic application preparation

This is a preparation worksheet, not a submitted application or approval.

## Current facts supplied by the founder

- Business status: registered (legal entity details not yet supplied)
- Product name: Cardspace
- Customer type: third-party customers
- Public website: not available yet
- Technical stack: Node.js / Express / MongoDB
- Interface: web and mobile-responsive
- Requested network: Mastercard (subject to program approval)
- Requested arrangement: Lithic Program Managed (ask Lithic to confirm fit)

## Recommended initial request

Ask Lithic to evaluate Cardspace for its Program Managed arrangement. Cardspace intends to provide a customer-facing software experience for virtual payment cards. Lithic's current documentation describes Program Managed as the model in which Lithic and its partner bank manage sponsorship, compliance, and operational functions while the platform focuses on product experience and integrations.

Do not describe Cardspace as approved, live, a bank, a Mastercard issuer, or a card program until the relevant agreements and approvals are in place.

## Draft program description — verify every statement before submission

Cardspace is a registered business developing a web and mobile-responsive software platform for customers who may be eligible to receive and manage virtual payment cards through an approved issuing program. Planned software features include customer account access, virtual-card management, card pause/resume controls, configurable spend controls where supported by the approved program, and transaction activity views.

Cardspace is seeking to discuss Lithic's Program Managed arrangement and the requirements for a customer-facing virtual-card program. Cardholder onboarding, identity verification, funding flows, transaction monitoring, customer disclosures, complaint handling, dispute handling, and marketing will be implemented only in accordance with the written program requirements and approvals provided by Lithic and its partner bank.

Requested network: Mastercard, subject to issuer, sponsor-bank, and network approval.

## Information to gather securely for Lithic

Do not put sensitive identity or tax data in this project file or send it in chat. Submit it only through Lithic's official secure onboarding process.

- Exact legal entity name and DBA, if any
- Entity type, state/country of formation, formation date, and registration details
- EIN / tax ID
- Physical operating address (Lithic's published guide says PO boxes, CMRA, virtual-office, and registered-agent addresses are not accepted as the physical address)
- Public business website
- Business phone and monitored contact email
- Control person and authorized signer details
- Ownership structure and every applicable 25%+ ultimate beneficial owner if the Program Managed path requires them
- Intended customer geography and customer eligibility
- Product details: debit, prepaid, charge, or credit construct; do not assume this is decided
- Funds flow: who funds the cards, source of funds, where funds are held, and how refunds/chargebacks/disputes are handled
- Expected number of customers and cards; monthly purchase volume; average and maximum ticket size
- Merchant categories and prohibited/restricted use cases
- Fraud, AML/sanctions, customer support, complaints, disputes, and incident-response processes
- Financial statements and volume forecasts if requested for underwriting

## Website preparation

A public website is not yet available. `public/company-site-draft.html` is a placeholder starter, not a production site. Replace all bracketed placeholders with accurate information, publish privacy/terms/contact information after legal review, and submit the actual URL to Lithic. Do not invent policies, addresses, legal names, customer claims, or support details.

## Critical restrictions

- Do not issue or distribute cards to third-party customers until Lithic and its bank partners have explicitly approved the program and required customer-facing materials in writing.
- Do not onboard cardholders or collect SSNs, identity documents, bank credentials, or card credentials in this app until the provider-approved flow and security requirements are implemented.
- Do not enable production API keys, live funding, or real card issuance based only on developer-account access.
- Never store PAN or CVV in this application. Production access to PAN/CVV is subject to PCI verification; use approved hosted/secure card-data components if the program requires display.

## Current software readiness

The starter provides authentication, a responsive dashboard, card-control routes, MongoDB models, and a Lithic API adapter. It is not production-ready. Before real customer issuance, complete the provider-approved account-holder workflow, account-token provisioning, webhook signature verification and idempotency, transaction reconciliation, MFA, password recovery, email verification, audit logs, monitoring, security review, and production deployment controls.


## Technical integration status (updated)

The Node.js adapter is configured for Lithic Sandbox by default and uses Lithic's raw API-key Authorization header. Virtual card creation requires a verified account token associated with the signed-in Cardspace customer. The adapter sends an Idempotency-Key and non-sensitive Cardspace tags. The `/webhooks/lithic` endpoint verifies the Events API HMAC signature and timestamp and deduplicates webhook IDs; it intentionally stores only event metadata. Event-specific account-holder, card, balance, and transaction reconciliation is still required before production.

Useful official references (re-check during implementation):
- API basics, environments and authentication: https://docs.lithic.com/docs/api-basics
- Program Managed vs. Processing: https://docs.lithic.com/v1.0/docs/po-vs-pm
- Card creation: https://docs.lithic.com/reference/postcards
- Account holders and KYC workflows: https://docs.lithic.com/docs/account-holders-kyc
- Events API and webhook verification: https://docs.lithic.com/v1.0/docs/events-api
