# Architecture

## Objectives
- Strong domain boundaries and separation of concerns.
- Privacy and authorization logic centralized and testable.
- Scalable modular structure for rapid iteration.

## Proposed Module Boundaries
- `auth`: identity, sessions, protected route checks
- `users`: account data and lifecycle
- `profiles`: profile data + profile visibility policy
- `recipes`: recipe CRUD and business rules
- `forks`: fork creation and lineage tracking
- `friendships`: social graph state transitions
- `feed`: aggregation/query of visible recipes
- `media`: upload, image processing, and protected media delivery
- `shared`: common utilities, errors, result types, config

## Data and Policy Model (High-Level)
- User
- Profile (`visibility`: `private | public`)
- Recipe (`visibility`: `private | friends-only | public`, `authorId`, language-agnostic metadata)
- RecipeTranslation (`recipeId`, `locale`, translatable fields including ingredients/steps JSON)
- Friendship (`requesterId`, `addresseeId`, `status`)
- RecipeFork (`sourceRecipeId`, `forkedRecipeId`, `forkedBy`)

Policy principles:
- API never returns entities before policy evaluation.
- UI does not assume access; backend is source of truth.
- Policy checks are composed functions, not scattered inline conditions.
- Media bytes are served only after backend visibility policy evaluation.

## Localization Strategy (Recipes)
- Keep one canonical `recipe_id` across locales.
- Store language-specific content in `recipe_translations` keyed by (`recipe_id`, `locale`).
- Keep ingredients in translation payload (`ingredients_json`) for MVP simplicity.
- Ingredient search is locale-scoped at this stage.

## State Management Guidance
- Use React Context for app-level cross-cutting concerns (theme, auth session context, app config).
- Use Redux Toolkit for complex client state and async flows (feed, recipe editing state, friendship workflows).
- Keep server state fetching strategy explicit and minimal.

## Suggested Directory Shape (Initial)
```txt
src/
  app/
  modules/
    auth/
    users/
    profiles/
    recipes/
    forks/
    friendships/
    feed/
  shared/
  test/
```

## NFRs
- Security: enforce privacy policies and secure session handling.
- Performance: responsive rendering and efficient queries.
- Maintainability: strict linting, typing, and modular interfaces.
