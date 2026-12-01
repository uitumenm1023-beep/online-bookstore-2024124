# Online Bookstore Constitution

Version: 1.0.0 · Drafted: 2026-12-01 · Status: **Approved by Munkhdul Uitumen, 2026-12-01**
Owner: Munkhdul Uitumen (2024124) · Course: Database Theory and Application

## Core Principles

### I. Data integrity first
D1 is the single source of truth for books, prices, stock and orders. The database enforces
integrity with PRIMARY KEY, FOREIGN KEY, UNIQUE and CHECK constraints (for example
`stock >= 0`, `quantity > 0`, unique `request_key`). Application code never relies on the
browser or an AI model for price or stock.

### II. Normalized relational model (3NF)
Every table is in third normal form. Each non-key column depends on the key, the whole key
and nothing but the key. Any deliberate denormalization (for example a read model) must be
documented as rebuildable from authoritative rows.

### III. Parameterized SQL only
All SQL that uses request input binds values with `?` parameters. String concatenation of user
input into SQL is forbidden. LIKE patterns escape `%`, `_` and `\` so input matches literally.

### IV. Atomic purchases (Lab 2+)
A purchase either fully succeeds (order, item, stock change, outbox event) or changes nothing.
Retries with the same request key never create a second order.

### V. Measurable acceptance criteria
Every requirement has an AC ID with an observable expected result. A feature is done only when
its ACs are checked by an automated test or a recorded SQL/API/browser result.

### VI. Actual evidence only
Test results, SQL output and screenshots come from real runs. Unrun checks are marked
**Not run**. Nothing is reported as passing from inspection alone.

### VII. Living specifications
Behavior changes start in the spec (a CHG entry plus an updated FR/AC), then code and tests.
Behavior that no approved requirement asks for is recorded and either specified or removed.

### VIII. UI / API / D1 consistency
What the React UI shows must match the Worker API response, which must match a direct SQL query.

### IX. Synthetic data, no real payments
Only synthetic customers and simulated purchases. No real personal data, payment details or
secrets in the repo, the React bundle, evidence or the wiki.

## Security and operations
- Writes are guarded by `WRITES_ENABLED === "true"`; the committed default is `"false"`.
- Errors use the `{error:{code,message}}` envelope and never leak SQL or stack traces.
- Remote migrations and deployments are run by the student only, after explicit approval.

## Development workflow
Constitution → specify → clarify → plan → tasks (approved) → implement → verify → converge.
AI agents implement only approved tasks; the student reviews every diff.

## Governance
This constitution overrides other practices. Amendments need a version bump, a dated note and
student approval.
