# Agent Runbook

This runbook defines how an agent should execute tasks in this repository.

## 1. Select and Validate Task
1. Pick the highest-priority `todo` task in `TASKS.md` with satisfied dependencies.
2. Confirm scope, out-of-scope, required tests, and definition of done.
3. If architecture/data/security/state direction changes, plan an ADR under `DECISIONS/`.

## 2. Prepare Execution
1. Convert task into an execution spec using `TASK_SPEC_TEMPLATE.md`.
2. List exact files expected to change before coding.
3. Keep implementation constrained to the task scope (`YAGNI`).

## 3. Implement
1. Apply code changes following `ARCHITECTURE.md` boundaries.
2. Centralize authorization/privacy logic; do not scatter policy checks.
3. Keep code modular, typed, and testable.
4. For any new or changed user-facing text, update `messages/en.json` and `messages/ru.json` in the same task.

## 4. Verify
Run project checks in this order (or closest equivalents once tooling exists):
```bash
npm run lint
npm run typecheck
npm test
npm run coverage
```

Docker dependency sync:
- The app container now runs `scripts/ensure-node-modules.sh` on startup.
- Any change to `package-lock.json` automatically triggers `npm ci` inside the app container volume.
- Keep `package.json` and `package-lock.json` committed together when adding/removing packages.

Database safety rules:
- Do not delete or reset the development database unless strictly necessary for the task.
- Treat `docker compose down -v`, schema drops, and similar destructive DB actions as exceptional.
- Prefer non-destructive verification commands first (`npm run lint`, `npm run typecheck`, `npm test`).
- For DB integration tests, use isolated test workflows and avoid touching the main dev DB volume.
- If destructive DB reset is required, state the reason in task notes and minimize scope.

Quality gate:
- Coverage must remain `100%` lines/statements/branches/functions per `TEST_STRATEGY.md`.

## 5. Record Completion
1. Remove completed task from `TASKS.md`.
2. Append it to `AGENT_COMPLETED_TASKS.md` using that file's template.
3. Include:
- Files changed
- Commands executed
- Test/coverage results
- Reviewer notes and known limitations

## 6. Human Review Flow
1. Human reviews with `REVIEW_CHECKLIST.md`.
2. If approved, move task entry to `ACCEPTED_TASKS.md`.
3. If rejected, keep in `AGENT_COMPLETED_TASKS.md` and add requested changes.
