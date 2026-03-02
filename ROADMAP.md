# Roadmap

## Planning Principles
- Deliver in small, testable increments.
- Keep scope tight for MVP (`YAGNI`).
- Enforce privacy rules as a first-class concern.

## Phase 0: Foundation
Goal: Create a production-ready baseline for development speed and quality.

Outcomes:
- Next.js app initialized with Mantine and TypeScript
- Dockerized local environment
- PostgreSQL integration setup
- CI checks for lint, typecheck, tests, and coverage gate
- Baseline auth/session strategy chosen and documented

Non-goals:
- Social feed ranking
- Notifications
- Media processing pipeline

## Phase 1: MVP Core Social Cooking Network
Goal: Deliver end-to-end usable product for recipes and privacy-aware sharing.

Outcomes:
- Authentication: register/login/logout
- User profile with visibility (`private`/`public`)
- Recipe CRUD with visibility (`private`/`friends-only`/`public`)
- Friendship model (request/accept/remove)
- Recipe forking flow with attribution
- Basic feed (latest visible recipes)
- Responsive UI for mobile/tablet/desktop

Non-goals:
- Full-text search
- Real-time chat
- Recommendation engine

## Phase 2: Hardening and Growth
Goal: Improve trust, maintainability, and performance.

Outcomes:
- Security hardening and threat model review
- Performance profiling and optimization
- Caching strategy
- Audit logs for critical actions
- Improved observability (structured logs, metrics)

## Release Milestones
- `M0`: Phase 0 done, CI green, local runbook validated
- `M1`: Phase 1 done, staging-ready
- `M2`: Phase 2 done, production-ready
