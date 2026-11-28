# OpenClaw project selection — Lab 0

- Date: 2026-11-28
- Channel: Telegram, bot @dul_bookstore_bot
- Agent: existing OpenClaw `main` agent (routing verified with `openclaw agents list --bindings`; no separate bookstore agent bound)
- Main workspace registry: `~/.openclaw/workspace/AGENTS.md` → `online-bookstore: /Users/munkhdul/Projects/online-bookstore-2024124`

## Prompt sent
Select the online-bookstore project at /Users/munkhdul/Projects/online-bookstore-2024124.
Use the existing main agent. Read AGENTS.md, README.md, skills/bookstore-sdd/SKILL.md,
wiki/WIKI-RULES.md. Report project, path, agent, Git status, Spec Kit, skills and Wiki status.
Do not modify any files. Do not create a new agent. Do not run remote operations.

## Agent reply (copied from Telegram)
- Selected Project: online-bookstore
- Repository Path: /Users/munkhdul/Projects/online-bookstore-2024124
- Agent Name: main
- Git Status: Clean (Branch: main)
- Spec Kit Status: Present (.specify/ directory contains workflows, templates, and integration config)
- Project Skills: Present (skills/bookstore-sdd/ and skills/bookstore-wiki/)
- Wiki Status: Present (wiki/ directory contains WIKI-RULES.md, index.md, log.md, and design decision logs)
- Missing Files / Configuration Problems: None.

## Check
- Correct repository selected: yes
- Agent is `main`: yes
- Files modified by the agent: none (`git status` clean after the reply)

Screenshot: `evidence/setup/openclaw-telegram.png`
