# Task Spec Template (AI-Executable)

Use this template when turning a backlog item into an execution-ready task for an agent.

## Metadata
- Task ID:
- Title:
- Owner: agent
- Status: todo
- Priority:
- Depends on:

## Goal
One sentence describing the intended outcome.

## Inputs
- Product context references:
- Architecture references:
- ADR references (if any):
- Constraints:

## Scope
- In scope:
- Out of scope:

## File Plan
- Files to create:
- Files to modify:
- Files to avoid:
- I18n impact (required): list all user-facing text changes and confirm updates in `messages/en.json` and `messages/ru.json`.

## Implementation Steps
1. 
2. 
3. 

## Commands (in order)
```bash
# setup

# implementation checks

# tests

# coverage
```

## Verification Gates
- [ ] Lint passes.
- [ ] Typecheck passes.
- [ ] Tests added/updated as required.
- [ ] Coverage target satisfied.
- [ ] Definition of done satisfied.

## Expected Artifacts
- PR summary notes:
- Test evidence (command + result):
- Coverage evidence:
- Reviewer notes:

## Completion Update
When complete, move task entry from `TASKS.md` to `AGENT_COMPLETED_TASKS.md` with evidence.
