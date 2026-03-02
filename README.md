# Cookbook App

Social network for cooking lovers: user profiles, visibility-aware recipes, media uploads, and protected media access.

## Tech Stack

- Next.js (App Router) + React + TypeScript
- Mantine UI
- PostgreSQL
- Docker / Docker Compose
- Vitest + Testing Library
- ESLint

## Run

### Prerequisites

- Node.js + npm
- Docker (recommended for PostgreSQL and integration tests)

### Infrastructure note

`npm run dev` assumes infrastructure is already configured.
At minimum, you need a reachable PostgreSQL instance and applied DB migrations.

### Local development

1. Install dependencies:

```bash
npm install
```

2. Start DB (Docker):

```bash
docker compose up -d db
```

3. Apply migrations:

```bash
npm run db:migrate
```

4. Start app:

```bash
npm run dev
```

App URL: `http://localhost:3000`

## Useful Commands

```bash
npm run lint
npm run typecheck
npm test
npm run coverage
npm run db:status
npm run db:migrate
npm run db:rollback
npm run db:test:integration
```

## TODO

- Add recipes creating feature
- Add friendship feature
- Add rich search features for recipes and public profiles
- Add short videos section
