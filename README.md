# RestoFlow — restaurant operating system

Next.js (App Router) · React · TypeScript · Tailwind v4 · Framer Motion · PostgreSQL · Prisma 6.

## Run it
```bash
npm install
npm run db          # terminal 1: starts a real local PostgreSQL on :5433 (data in .pgdata/)
npm run db:push     # create tables
npm run db:seed     # sample restaurant "Dar Zitoun" + 800+ historical orders
npm run dev         # terminal 2 -> http://localhost:3000
```
To use your own PostgreSQL instead of `npm run db`, change `DATABASE_URL` in `.env`.
**Before deploying:** set a long random `AUTH_SECRET`.

Demo logins (password `demo1234`): owner@ / manager@ / cashier@ / kitchen@ / waiter@ `restoflow.dev`.
Public menu: `/m/dar-zitoun?table=3`.

## Architecture notes
- One database for every module. Order creation (`src/lib/orders.ts`) runs in a transaction: prices are recomputed
  server-side, a unique code (`DA-000824`) is issued, the table is occupied, and recipe ingredients are deducted.
- Revenue = fully paid, non-cancelled orders, so completing a sale updates dashboard/reports immediately.
- Real-time: server-sent events (`/api/events`) from an in-process bus. Fine for a single server instance;
  for multi-instance deployments swap `src/lib/events.ts` for Postgres LISTEN/NOTIFY or Redis.
- Payments are only *recorded*. Card payments require the terminal approval reference; no gateway is simulated.
- RBAC: `src/lib/perms.ts`, enforced in every page (`requirePage`) and server action (`requireAction`).
- i18n FR/AR/EN with RTL via `<html dir>`; dictionary in `src/lib/i18n.ts`.
