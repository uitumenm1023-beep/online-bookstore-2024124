# Design Decisions
Course guidance adopted for Lab 0 (2026-11-28). Student-specific decisions will be added from Lab 1.

## DD-001 — D1 as Source of Truth
D1 is the authoritative relational database. React only displays verified data from Worker APIs. Workers AI must not invent prices or stock.

## DD-002 — Single Main Agent
Use the existing OpenClaw `main` agent. Do not create a separate bookstore agent.

## DD-003 — Same-Origin Architecture
React assets and API requests are served through the same Cloudflare Worker (verified: `/`, `/assets/app.js` and `/api/health` all returned 200 on 127.0.0.1:8787).

## DD-004 — Integer Money Representation
Store money as integer cents (`price_cents`).

## DD-005 — Individual Extension: University Textbook Store
Proposed M:N `courses` ↔ `books` via junction table `course_books` with composite PK. Source: `docs/proposal.md`. Status: draft, not approved.
