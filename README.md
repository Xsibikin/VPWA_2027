# VPWA_2027
Creating messenger like slack or telegram using technologies: Vue.js with Quasar framework

## Running the app

Requirements: Node.js 24+, pnpm, PostgreSQL.

1. Create the database role and the database (once, `psql` asks for the `postgres` password):

   ```sh
   psql -U postgres -h localhost -c "CREATE ROLE gather LOGIN PASSWORD 'gather'" -c "CREATE DATABASE gather OWNER gather"
   ```

2. Install dependencies and prepare the backend environment:

   ```sh
   pnpm install
   cp apps/backend/.env.example apps/backend/.env
   pnpm --filter @vpwa/backend exec node ace generate:key
   ```

3. Create the tables and the demo data:

   ```sh
   pnpm db:fresh
   ```

4. Start the server (http://localhost:3333) and the client (http://localhost:9000) in two terminals:

   ```sh
   pnpm dev:backend
   pnpm dev
   ```

Open the client at `http://localhost:9000`. From another computer in the same network use this
computer's address, e.g. `http://192.168.1.20:9000`: in development the client calls the API on port
3333 of the same address, and the server listens on all network interfaces (`HOST=0.0.0.0`).
Windows may ask to allow Node.js through the firewall. Demo accounts: `demo@slack.clone`, `olivia@studionorth.co`, `james@studionorth.co`, …,
all with the password `demo1234` (see `apps/backend/database/seeders/demo_seeder.ts`). To chat as two
users, use a normal and a private browser window.

## PWA production build

Build the installable PWA (`apps/frontend/dist/pwa`). The service worker part has its own
dependencies, install them once before the first build:

```sh
pnpm --dir apps/frontend/src-pwa install
pnpm build:pwa
```

Without `API_URL` the client calls port 3333 on the same host the page was opened from, so the build
also works from a phone in the same network (`http://<pc-ip>:4173`). Set `API_URL` only when the API
runs on a different host; a value such as `http://localhost:3333` only works on the PC itself.

For production backend deployments (`NODE_ENV=production`), set `CORS_ORIGIN` in `apps/backend/.env` to a comma-separated list of allowed client origins (defaults to `http://localhost:9000,http://127.0.0.1:9000,http://localhost:4173`).

## Structure

- `apps/frontend` – Quasar PWA (Vue 3, TypeScript, Pinia, Workbox)
- `apps/backend` – AdonisJS 7 API (Lucid + PostgreSQL, session auth, websockets via `@rlanz/socket`)
- `packages/shared` – types shared by both
- `docs` – project documentation (`DOKUMENTACIA.md`), physical ERD, architecture diagram, and screenshots
