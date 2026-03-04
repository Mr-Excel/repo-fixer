# RepoFixer

Production-grade SaaS for managing repositories, environment variables, secrets (Vault), and AI-assisted tickets. Built with Next.js (App Router), TypeScript, MongoDB, and Groq (Llama 3.3 70B).

## Features

- **Auth**: Email/password, passwordless OTP, GitHub & Google OAuth. Secure httpOnly cookies; no tokens in client storage.
- **Onboarding**: Typeform-like flow; progress saved per step.
- **Integrations**: Connect GitHub; link repositories; tokens stored with 3-layer encryption.
- **Repositories**: Per-repo env editor with Vault linking, raw .env import, and compiled preview.
- **Vault**: Encrypted secrets with category icons; reveal only after re-auth (password or OTP).
- **Tickets**: Bug/Feature/Task with AI-guided composer (missing-info chips, title/acceptance/steps suggestions). View: content + Q&A-style comments (AI answers) + iframe preview (URL allowlist).
- **Settings**: Change password, sign out, request account deletion (24h delay, cancel within window).

## Security

- **No localStorage/sessionStorage** for auth or secrets.
- **3-layer encryption** (server-side) for vault secrets, integration tokens, and repo env files:
  - Layer A: AES-256-GCM with per-secret DEK.
  - Layer B: DEK wrapped with KEK from `ENCRYPTION_MASTER_KEY_1`.
  - Layer C: User-bound wrap with `ENCRYPTION_MASTER_KEY_2` + `ENCRYPTION_MASTER_KEY_3` + userId.
- **Argon2id** for passwords + pepper.
- **OTP**: Hashed only, expiry, attempt limit, rate limit (1 per 60s).
- **Sessions**: Server-side (MongoDB); cookie holds only opaque session id.
- **Audit logs** for sensitive actions.

## Setup

1. **Clone and install**

   ```bash
   npm install --legacy-peer-deps
   ```

2. **Environment**

   Copy `.env.example` to `.env.local` and set:

   - `MONGODB_URI`, `MONGODB_DB_NAME`
   - `NEXTAUTH_URL`, `AUTH_SECRET` (e.g. `npx auth secret`)
   - `AUTH_PEPPER` (long random string)
   - `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` (and optionally Google)
   - `ENCRYPTION_MASTER_KEY_1`, `ENCRYPTION_MASTER_KEY_2`, `ENCRYPTION_MASTER_KEY_3` (strong random strings)
   - `GROQ_API_KEY` (for ticket AI)

3. **Run**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`. Sign up or sign in; complete onboarding; connect GitHub and link a repo.

## Delayed account deletion

Deletion is scheduled 24 hours after request. To actually remove accounts after the delay, run the cleanup script (e.g. via cron):

```bash
node scripts/process-deletions.js
```

Ensure `MONGODB_URI` (and encryption keys if you need to wipe encrypted data) are set in the environment when running the script.

## Scripts

- `npm run dev` – development
- `npm run build` – production build
- `npm run start` – production start
- `node scripts/process-deletions.js` – process scheduled account deletions (run periodically)

## Project structure

- `app/` – App Router routes and layouts
- `app/(app)/` – Authenticated app shell (Integrations, Repositories, Vault, Tickets, Settings)
- `app/auth/` – Login, signup, passwordless, forgot/reset, error
- `app/api/` – Route handlers (auth, onboarding, integrations, repositories, vault, tickets, settings)
- `auth.ts` – NextAuth config (Credentials, GitHub, Google, MongoDB adapter)
- `lib/` – DB, encryption, auth helpers, validation, Groq, vault, env-file utils
- `components/` – UI (button, input, label, sheet, app-shell, auth OTP, etc.)

## UI

- Tailwind + design tokens in `app/globals.css` (single accent, spacing, motion).
- Minimal collapsible left nav; focus panels; no generic dashboard clutter.
- Wireframes: `docs/WIREFRAMES.md`.
