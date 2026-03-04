# UI Wireframes — Minimal, Calm, Elegant

Single accent color. Generous whitespace. No generic dashboard clutter.

---

## Auth (`/auth/*`)

- **Layout**: Single column, max-width ~400px, centered in viewport. No cards; optional subtle border or none.
- **Hierarchy**: Logo/wordmark top center → primary CTA (e.g. “Sign in”) → secondary links (“Passwordless”, “Forgot password?”, OAuth buttons).
- **OTP screen**: One line of copy: “We sent a code to name@example.com”. Six segmented input boxes in a row; auto-advance on digit; full paste support. Below: “Resend code” (disabled for 60s with countdown). Clear, calm error under inputs.
- **Errors**: Inline below field, muted red, no harsh tone.
- **OAuth**: “Continue with GitHub” / “Continue with Google” as secondary buttons.

---

## Onboarding (`/onboarding`)

- **Layout**: Full viewport, one question per screen. No sidebar.
- **Progress**: Thin progress bar or step indicator at top (e.g. “2 of 5”), subtle.
- **Content**: One question as heading; single input or small set of options (e.g. industry dropdown, headcount range).
- **Actions**: Bottom: “Back” (text link), “Continue” (primary). Enter advances.
- **Motion**: Step transition with framer-motion (slide out / slide in, ~200ms).

---

## App Shell (all authenticated routes)

- **Left nav**: Minimal, collapsible. Labels: Integrations, Repositories, Vault, Tickets, Settings. Icon + label; collapse to icons only. No “Dashboard” home; first item can be default redirect.
- **Main area**: Generous padding, no dense grids. One focus panel per flow where possible.

---

## Integrations (`/integrations`)

- **Header**: “Integrations” + one short intro line.
- **List**: Curated list (not grid). One row per integration: provider icon + name + status. GitHub: “Connect” or “Connected” + “Manage”. Others: “Coming soon” (disabled).
- **After Connect (GitHub)**: Refined modal/sheet. Fetch repos at runtime. Repos as minimal rows: repo name, “Link” action. Accordion per row for metadata. No heavy table.

---

## Repositories (`/repositories`, `/repositories/[id]`)

- **List**: Simple list of linked repos (name, provider icon, last updated). Click → detail.
- **Detail**: Repository detail page. Left (~2/3): repo name + env editor. Right (~1/3): collapsible metadata panel.
- **Env editor**: Key/value rows; “Add row”; searchable vault picker per key; “Import from .env” (textarea); “Preview compiled env” (read-only drawer). Inline validation. Clean, minimal.

---

## Vault (`/vault`)

- **List**: Password-manager feel. One row per secret: provider icon, name, masked value (e.g. `••••••ABCD`). Actions: Copy (with feedback), Reveal (opens re-auth: password or OTP).
- **Add secret**: Focused sheet. Category/provider (with broad icon set), name, value. Save. Never show full secret by default; reveal only after re-auth.

---

## Tickets (`/tickets`, `/tickets/new`, `/tickets/[id]`)

- **List**: Simple list of tickets (title, type, status). “New ticket” prominent.
- **Composer (New ticket)**: Structured form (title, type, description, etc.). **Not chat.** As user types description: inline “Missing info” chips (e.g. “Which page?”, “Acceptance criteria?”); expandable suggestions panel; one-question-at-a-time inline prompt. AI suggests title, acceptance criteria, steps to reproduce, etc. User accepts/rejects each. All in one form view.
- **Ticket view**: Two-pane. Left: ticket content + comments. Comments = Q&A style: user question, AI answer as expandable “insight card”. Right: iframe preview (URL allowlist/validation).

---

## Settings (`/settings`)

- **Sections**: Change password (current + new + confirm). Logout (button). Delete account: strong copy, confirmation step, 1-day delayed deletion, option to cancel within window. No decorative cards; clear hierarchy.
