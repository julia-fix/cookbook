# AI Assistant Project Context

## Project Description
Build a social network for cooking lovers where users can:
- Publish recipes with visibility controls: `private`, `friends-only`, or `public`
- Configure user profile visibility as `private` or `public`
- Fork someone else's recipe and modify it as their own version

## Core Engineering Requirements
- Follow principles: `DRY`, `KISS`, `SOLID`, `YAGNI`, and `Separation of Concerns`
- Maintain `100%` code coverage via automated tests
- Use a modern UI design language
- Ensure responsive behavior and performance optimization for all device sizes

## Required Tech Stack
- Docker
- PostgreSQL
- Next.js
- Mantine
- React Context
- Redux Toolkit

## Notes For Future Development
- Keep architecture modular and easy to scale
- Prefer clear domain boundaries (auth, profiles, recipes, social graph, privacy)
- Design privacy rules early and enforce them consistently across API and UI
- Preserve development data by default: do not reset/delete PostgreSQL volumes unless truly necessary
- Avoid destructive DB commands in normal workflows; prefer isolated test databases for integration tests

## Task Governance
- Active backlog lives in `TASKS.md`
- Agent-completed tasks awaiting review move to `AGENT_COMPLETED_TASKS.md`
- Human-reviewed and approved tasks move to `ACCEPTED_TASKS.md`
- Agent execution workflow is defined in `AGENT_RUNBOOK.md`
- Execution-ready task format is defined in `TASK_SPEC_TEMPLATE.md`
- TASK-001 execution baseline is defined in `TASK-001_EXECUTION_CHECKLIST.md`
