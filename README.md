# tableturn

TableTurn – Food Ordering and Billing Platform

## Repository Structure

- `app/` – Backend API (Node.js, Express 5, TypeScript, Prisma 6, PostgreSQL, Vitest)
- `web/` – Web frontend (React 19, TypeScript, Vite 8)
- `kitchen-screen/` – Initial Tandoor kitchen station prototype (React, Vite)
- `docs/` – Project documentation (BRD work division, client clarification questions)

## Backend Setup (`app/`)

```bash
cd app
npm ci
cp .env.example .env # configure DATABASE_URL and JWT_SECRET
npx prisma generate
npx prisma migrate deploy
npm run build
npm start
```

### Run Backend Tests & Typechecks

```bash
cd app
npm test
npm run typecheck:tests
npm run typecheck:scripts
```

## Frontend Setup (`web/`)

```bash
cd web
npm ci
npm run dev
npm run build
npm run lint
```

## Docker Build (Backend)

```bash
docker build -t tableturn-api .
docker run -p 10000:10000 --env-file app/.env tableturn-api
```
