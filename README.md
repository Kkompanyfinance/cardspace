# Cardspace — Virtual Card Platform

Responsive web/mobile dashboard and Node.js API scaffold for a real card-issuing program. The first issuer adapter targets Lithic.

## Important: this is not yet authorized for live issuance

The project is a working application scaffold, not a live Mastercard program. Real issuance requires:
- An issuer/program approval and signed provider agreements.
- Completed business and cardholder KYC/KYB checks as required by the program.
- An issuer account token for each verified cardholder.
- An approved production API key and any required card-data/PCI compliance verification.
- Funding, settlement, dispute, fraud, privacy, and regulatory processes established with the issuer.

The app deliberately does not simulate real cards, invent PAN/CVV values, or expose full card credentials. It only stores provider card tokens and masked last-four values. Do not collect or store PAN/CVV in this application.

## Requirements

- Node.js 20+
- MongoDB 6+
- Approved Lithic developer/program account for provider integration

## Run locally

```bash
npm install
cp .env.example .env
```

Set a private MongoDB URI and a unique JWT secret before starting. For a local MongoDB instance, use `mongodb://127.0.0.1:27017/cardspace`. The API now refuses to start without a database connection string and a valid JWT secret.

Edit `.env`:
- Set `JWT_SECRET` to a long random secret (at least 32 characters).
- Set `MONGODB_URI`.
- For initial local UI/auth testing, leave `LITHIC_API_KEY` blank. Card creation will correctly remain unavailable. Add the Sandbox API key only to the server `.env`; add the Events API signing secret only after creating the webhook subscription.
- Keep `LITHIC_ENV=sandbox` while testing. Do not switch to production until the issuer has approved your program and production access.

Then:

```bash
npm run dev
```

Or run the app and MongoDB together with Docker Compose. Set `JWT_SECRET` in your shell or deployment secret store first:

```bash
export JWT_SECRET="$(openssl rand -base64 48)"
docker compose up --build
```

Run automated webhook-signature tests with `npm test`.

Open http://localhost:3000.

## API

- `GET /api/health`
- `POST /api/auth/register` — email + password (minimum 12 characters)
- `POST /api/auth/login`
- `GET /api/cards`
- `POST /api/cards` — creates a real virtual card only when the authenticated user has an issuer-approved account token
- `POST /api/cards/:id/freeze`
- `POST /api/cards/:id/unfreeze`
- `DELETE /api/cards/:id` — permanently closes the provider card
- `GET /api/transactions`
- `GET /api/blockchain/network` — reads chain ID and block height from the configured EVM JSON-RPC endpoint
- `GET /api/blockchain/balance/:address` — reads an ETH balance for a validated public wallet address
- `POST /webhooks/lithic` — verifies Lithic Events API HMAC signatures, rejects stale/replayed timestamps, and deduplicates webhook IDs

Authenticated routes require `Authorization: Bearer <JWT>`.

## Provider integration

The Lithic adapter in `src/services/issuer.js` uses:
- Sandbox: `https://sandbox.lithic.com/v1`
- Production: `https://api.lithic.com/v1`
- `Authorization: <API key>` header
- `POST /cards` for virtual card creation, with a per-request idempotency key and non-PII Cardspace tags
- `PATCH /cards/{card_token}` with `state: PAUSED`, `OPEN`, or `CLOSED` for card controls

A card is created only if the signed-in user has `issuerVerificationStatus=approved` and a provider-issued `issuerAccountToken`. This starter intentionally does not implement an unapproved KYC flow or let users supply their own provider account token. Add the provider's approved onboarding/KYC workflow and secure account-token provisioning before enabling customer issuance.

The webhook endpoint validates Lithic Events API signatures using `LITHIC_WEBHOOK_SECRET`, enforces a five-minute timestamp window, and stores only event ID/type for duplicate detection (not raw payload). It is an ingestion foundation, not a complete event processor: map the exact events enabled for your program to account-holder verification, card state, balances, and transaction records; add reconciliation and operational alerting before launch. Transactions are currently read from the local transaction collection. The blockchain endpoints are read-only and connect to the EVM RPC URL configured by the operator. They do not move crypto, convert crypto to fiat, or fund Lithic card accounts; any funding rail requires a separately approved and implemented flow.

## Live-issuing safety lock

Production mode refuses to start unless both `LITHIC_PROGRAM_APPROVED=true` and `ENABLE_LIVE_ISSUING=true` are explicitly set. The Lithic adapter also refuses production API calls unless both flags and a production API key are present. Do not set these flags until Lithic has approved the Cardspace program in writing and provided production access. Sandbox and Production credentials/data are separate.

## Before production

1. Obtain written issuer/program approval for the intended business model and card use case.
2. Complete provider onboarding and KYC/KYB.
3. Implement the exact Lithic-approved account-holder onboarding and verification flow; provision each customer's account token only after the required approval. Do not accept account tokens from browser input.
4. Configure a Lithic Events API HTTPS subscription to `/webhooks/lithic`, place its signing secret in `LITHIC_WEBHOOK_SECRET`, and implement event-specific processing and reconciliation.
5. Add MFA, password reset, email verification, audit logging, alerts, fraud monitoring, and operational support.
6. Perform security review, penetration testing, PCI scope assessment, privacy/legal review, and disaster recovery testing.
7. Deploy behind HTTPS with secrets in a managed secret store, database backups, least-privilege access, and monitoring.
8. Confirm Mastercard branding, BIN, disclosures, and program materials with the issuer. Do not imply a card is issued by Mastercard until the approved program permits it.

## Security notes

- `.env` is excluded from Git.
- Never send provider API keys to the browser.
- Do not log request bodies or sensitive card data.
- Never store CVV after authorization.
- Use short-lived access tokens and add MFA/refresh-token rotation before production.
- `JWT_SECRET` must be unique and securely managed.
- Restrict CORS to your actual production origin.
- Add webhook signature validation before processing issuer events.

## Cardspace application preparation

See `APPLICATION-PREP.md` for a customer-card-program application worksheet and `public/company-site-draft.html` for a clearly marked public website draft. Replace placeholders with accurate legal/business information and obtain legal and issuer review before publication. The website draft is not a live offer and does not imply issuer approval.

Because this product is intended for third-party customers, request Lithic's **Program Managed** evaluation first unless Lithic advises otherwise. Do not distribute cards to customers until written program and marketing-material approvals are in place.


## Bank-funded Consumer Prepaid Ledger (new)

The funding API is mounted at `/api/funding` and requires the same Bearer JWT as the rest of the customer API. It implements the Lithic-processed ACH model (not the externally-held/modular model):

- `GET /api/funding/financial-accounts` — list the authenticated customer's Lithic financial accounts.
- `POST /api/funding/bank-accounts` — add a customer-owned US checking/savings account using Lithic micro-deposit verification. Raw routing/account numbers are forwarded to Lithic and are not persisted by Cardspace.
- `POST /api/funding/bank-accounts/:id/verify` — verify two micro-deposit amounts in cents.
- `GET /api/funding/bank-accounts` — list masked bank-account metadata.
- `POST /api/funding/ach` — initiate an ACH `COLLECTION` using WEB authorization, integer cents, a verified bank account, and an idempotency key.
- `GET /api/funding/ach` and `GET /api/funding/ach/:id` — list and refresh ACH payments from Lithic.
- `GET /api/funding/balance` — read the customer's Lithic ISSUING account balance.

Required environment: `LITHIC_OPERATING_FINANCIAL_ACCOUNT_TOKEN` must be the program-level OPERATING account provisioned by Lithic. The customer `account_token` and the customer's `ISSUING` financial-account token are different identifiers. Cardspace resolves the customer's ISSUING token from `GET /financial_accounts?account_token=...`; it does not accept one from the browser.

ACH is not spendable when submitted or merely settled. Cardspace tells the customer to wait for Lithic's `ACH_ORIGINATION_RELEASED` event; the documented default hold is two business days, subject to the approved program. ACH return/rejection events must be reconciled and handled before any balance display or card funding decision. The current `GET /api/funding/ach/:id` endpoint refreshes the authoritative payment object from Lithic.

### Required approvals and production gates

This code does not activate live issuing or ACH. Lithic must provision and approve the consumer prepaid program, confirm Lithic-processed payments/ACH collection support, approve the customer KYC workflow and ACH limits/SEC code/hold period, and provide production credentials and webhook configuration. The production startup lock remains in place. Do not set `LITHIC_PROGRAM_APPROVED=true` or `ENABLE_LIVE_ISSUING=true` until written approval is received. Never commit `.env` or share API keys.

### API examples

Add a bank account (send these sensitive values only over HTTPS from a secure, issuer-approved customer flow):

```json
{
  "owner": "Customer Legal Name",
  "type": "CHECKING",
  "routingNumber": "9-digit-routing-number",
  "accountNumber": "customer-account-number",
  "name": "Personal checking"
}
```

Verify micro-deposits:

```json
{ "microDeposits": [19, 89] }
```

Initiate ACH after verification and explicit customer authorization:

```json
{
  "bankAccountId": "Cardspace-bank-account-id",
  "amountCents": 5000,
  "method": "ACH_NEXT_DAY",
  "authorizationAccepted": true,
  "idempotencyKey": "UUID"
}
```

The example amount is 50.00 USD. Configure real program limits with Lithic; the default code cap is a conservative local guardrail, not a Lithic-approved limit.
