# Test Strategy

## Quality Bar
- Required coverage: `100%` lines, statements, branches, and functions.
- No merge if any quality gate fails.

## Test Pyramid
- Unit tests: domain services, policy functions, reducers/selectors.
- Integration tests: API routes + database + policy enforcement.
- End-to-end tests: critical user journeys (auth, create recipe, fork, visibility checks).

## Priority Scenarios
- Visibility matrix for profiles and recipes across anonymous/user/friend/owner contexts.
- Friendship lifecycle transitions and edge conditions.
- Fork lineage integrity and attribution correctness.
- Auth/session boundaries for protected operations.

## Tooling Expectations
- Fast local test feedback loop.
- Deterministic fixtures and isolated test data.
- CI pipeline runs lint, typecheck, tests, and coverage gate.

## Definition of Done for Any Feature
- Unit and integration tests added for new logic.
- Existing tests updated for behavior changes.
- Coverage remains at `100%`.
- Negative-path tests included for auth and privacy constraints.
