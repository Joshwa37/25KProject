# Arishu Films — Creator Platform & Crowdfunding Hub

A modern web application connecting creators, talent, backers, and filmmakers. Built with Next.js 16 (App Router), TailwindCSS, Express.js backend, Supabase (PostgreSQL & Auth), and Stripe Connect.

---

## 1. Stripe Connect Architecture & Money Movement

The platform uses **Stripe Connect Standard Accounts** (`type: "standard"`). Creators complete identity verification (KYC) and link their external bank accounts directly inside Stripe-hosted onboarding. No platform-side KYC or banking forms exist.

### Money Movement & 1% Platform Fee
1. **Backer Contribution**: Backers contribute via Stripe Checkout sessions. Funds accumulate in the Arishu platform Stripe balance in USD.
2. **Campaign Closure**: When a campaign ends or is closed by the creator:
   - The platform calculates the authoritative settlement: `Gross - 1% Arishu Fee = Creator Gross Payable`.
   - Example: $100.00 Gross &rarr; $1.00 Platform Commission (1%) &rarr; $99.00 Net Creator Payable.
3. **Automated Transfer & Settlement State Flow**:
   - If the creator has completed Stripe onboarding (`charges_enabled: true` and `payouts_enabled: true`), the backend automatically initiates a Stripe Transfer via `stripe.transfers.create({ amount, currency: 'usd', destination: creator_stripe_account_id })` with a deterministic idempotency key.
   - **Critical State Flow**:
     $$\text{Stripe Transfer Created} \longrightarrow \mathbf{status = \text{"in\_transit"}}$$
     *(Funds are now in the creator's connected Stripe balance. The transfer does **NEVER** mark the settlement as `"paid"` directly).*
   - When Stripe delivers the funds from the creator's connected balance to their external bank account, Stripe dispatches the Connect webhook `payout.paid`.
     $$\text{Connect Webhook: } payout.paid \longrightarrow \mathbf{status = \text{"paid"}}$$
     *(Settlement is marked `"paid"` with external bank confirmation and timestamp).*
   - If a bank payout fails, Stripe dispatches `payout.failed`:
     $$\text{Connect Webhook: } payout.failed \longrightarrow \mathbf{status = \text{"in\_transit"}} \text{ with diagnostics in } admin\_notes$$
   - If a campaign closes before the creator completes onboarding:
     $$\mathbf{status = \text{"pending"}} \quad (\text{Held safely on platform balance until onboarding is finished})$$
     Upon subsequent onboarding completion, the `account.updated` webhook automatically triggers the pending settlement processor to execute the transfer.

---

## 2. Stripe Webhook Configuration (Dual Signing Secrets)

Both platform and connected-account events are routed through a single, unified endpoint on the backend:
```
POST https://<your-domain>/api/payments/stripe/webhook
```

Because Stripe separates platform account events from connected account events in the Dashboard, you must register **two separate webhooks** in the Stripe Sandbox Dashboard:

### Registration A: Platform Events ("Events on your account")
- **Endpoint URL**: `https://<your-domain>/api/payments/stripe/webhook`
- **Listening To**: *Events on your account*
- **Environment Variable**: `STRIPE_PLATFORM_WEBHOOK_SECRET=whsec_...`
- **Required Events**:
  - `checkout.session.completed`
  - `checkout.session.expired`
  - `payment_intent.succeeded`
  - `charge.refunded`

### Registration B: Connect Events ("Events on Connected accounts")
- **Endpoint URL**: `https://<your-domain>/api/payments/stripe/webhook` *(same URL)*
- **Listening To**: *Events on Connected accounts*
- **Environment Variable**: `STRIPE_CONNECT_WEBHOOK_SECRET=whsec_...`
- **Required Events**:
  - `account.updated`
  - `payout.paid`
  - `payout.failed`

### Legacy Single-Secret Fallback (Optional)
If only a single unified secret is available in legacy environments, `STRIPE_WEBHOOK_SECRET=whsec_...` can be provided. The backend dynamic secret resolver `getWebhookSecrets()` validates signatures against all configured secrets while rejecting forged or tampered signatures.

---

## 3. Environment Configuration

### Backend (`backend/.env`)
```bash
PORT=5000
SUPABASE_URL=https://<project-id>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
STRIPE_SECRET_KEY=sk_test_...

# Stripe Webhook Signing Secrets
STRIPE_PLATFORM_WEBHOOK_SECRET=whsec_...
STRIPE_CONNECT_WEBHOOK_SECRET=whsec_...
# Legacy Fallback (optional):
# STRIPE_WEBHOOK_SECRET=whsec_...

ALLOWED_ORIGINS=http://localhost:3000,https://25-k-project.vercel.app
```

### Frontend (`frontend/.env.local`)
```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-id>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
NEXT_PUBLIC_BACKEND_URL=https://25-k-project.vercel.app
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

---

## 4. Running the Project Locally

### 1. Start the Backend
```bash
cd backend
npm install
npm run dev
# Server runs on http://localhost:5000
```

### 2. Start the Frontend
```bash
cd frontend
npm install
npm run dev
# App runs on http://localhost:3000
```

---

## 5. Automated Verification Test Suite

Run the automated test suite from `backend/`:

- **Dual Webhook Cryptographic Verification**:
  ```bash
  node scripts/test_dual_webhook_secrets.js
  ```
- **Phase 2 Live Webhook Verification (Platform & Connect)**:
  ```bash
  node scripts/verify_phase2_webhooks.js
  ```
- **Phase 4 Live Sandbox Money Movement & Payouts**:
  ```bash
  node scripts/verify_phase4_payouts.js
  ```
- **Full 16-Point End-to-End Regression Suite**:
  ```bash
  node scripts/test_exact_16_point_flow.js
  ```
