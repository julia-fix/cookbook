# Review Checklist

Use this checklist when moving tasks from `AGENT_COMPLETED_TASKS.md` to `ACCEPTED_TASKS.md`.

## Task Validation
- [ ] Task ID and title match the original task in `TASKS.md`.
- [ ] Scope matches the task definition.
- [ ] Out-of-scope items were not introduced.
- [ ] Definition of done is fully satisfied.

## Code Quality
- [ ] `DRY`, `KISS`, `SOLID`, `YAGNI`, and separation of concerns are respected.
- [ ] Code is modular and consistent with `ARCHITECTURE.md` boundaries.
- [ ] No obvious dead code or unnecessary abstractions.
- [ ] Naming and structure are clear and maintainable.

## Testing and Coverage
- [ ] Required unit tests were added/updated.
- [ ] Required integration tests were added/updated.
- [ ] End-to-end coverage is included where task requires it.
- [ ] Coverage is `100%` (lines/statements/branches/functions).
- [ ] Negative-path tests exist for auth/privacy-sensitive behavior.

## Security and Privacy
- [ ] Auth checks are correctly enforced.
- [ ] Privacy/visibility rules are enforced server-side.
- [ ] No sensitive data exposure in API/UI/logs.
- [ ] Input validation and error handling are adequate.

## UX and Product Behavior
- [ ] Behavior matches product requirements in `AI_ASSISTANT_CONTEXT.md`.
- [ ] UI is responsive on mobile/tablet/desktop.
- [ ] Modern design expectations are met.
- [ ] Performance impact is acceptable for the scope.
- [ ] All new/changed user-facing text is added/updated in both `messages/en.json` and `messages/ru.json`.

## Delivery Hygiene
- [ ] Relevant documentation was updated.
- [ ] ADR added/updated for architecture-impacting changes.
- [ ] Reviewer notes are captured in `AGENT_COMPLETED_TASKS.md`.
- [ ] Acceptance notes are captured in `ACCEPTED_TASKS.md`.

## Decision
- [ ] Approved: move task entry to `ACCEPTED_TASKS.md`.
- [ ] Changes requested: keep task in `AGENT_COMPLETED_TASKS.md` and add feedback.
