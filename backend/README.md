# EcoTrack – Backend

REST API for EcoTrack, the environmental issue reporting platform. People belong to a residence (a hall, hostel or neighbourhood), and reports, upvotes and comments are shared inside it.

**Stack:** Node.js, Express 5, TypeScript, MongoDB Atlas (Mongoose), JWT auth, Cloudinary for photos.

API reference: [API.md](API.md) · Database design: [DATABASE.md](DATABASE.md)

## Requirements

- Node.js 20 or newer
- A MongoDB Atlas cluster (free tier is fine). Under **Network Access**, allow `0.0.0.0/0`.
- A Cloudinary account (free) if you want photo uploads. Without it, everything else still works.

## Run locally

```bash
npm install
cp .env.example .env     # then fill in the values (see below)
npm run db:migrate       # creates or renames collections, validators and indexes
npm run seed             # creates the 5 categories and the superuser (re-run to sync the password)
npm run dev              # http://localhost:5000
```

Check it is up: open http://localhost:5000/api/health — you should see `{"status":"ok","db":"connected"}`.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | no | `development` (default) or `production` |
| `PORT` | no | Port to listen on (default `5000`; Render sets this automatically) |
| `CLIENT_URLS` | yes | Comma-separated frontend origins allowed by CORS, e.g. `http://localhost:5173,https://ecotrack.vercel.app` |
| `MONGODB_URI` | yes | MongoDB Atlas connection string |
| `DNS_SERVERS` | no | Set to `8.8.8.8,1.1.1.1` only if connecting fails with `querySrv ECONNREFUSED` (some networks block the Atlas DNS lookup) |
| `JWT_SECRET` | yes | At least 32 random characters. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | no | Token lifetime, `30d` (default) = 1 month |
| `BCRYPT_ROUNDS` | no | Password hashing cost (default `10`) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | for photos | From the Cloudinary dashboard |
| `CLOUDINARY_FOLDER` | no | Folder for uploaded photos (default `ecotrack`) |
| `MAX_UPLOAD_MB` | no | Max photo size (default `5`) |
| `DB_MAX_POOL_SIZE` | no | MongoDB connection pool size (default `10`) |
| `RATE_LIMIT_MAX` | no | Requests per IP per 15 min (default `300`) |
| `AUTH_RATE_LIMIT_MAX` | no | Failed log-in/sign-up attempts per IP per 15 min (default `20`) |
| `BREVO_API_KEY` | for sign-up on Render | Sends the 6-digit sign-up code through Brevo's API. Use this on Render: its free plan blocks SMTP. The sender is `MAIL_FROM`, which must be confirmed in Brevo |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | for sign-up | Or send the code over SMTP, e.g. Gmail (`smtp.gmail.com`, `587`, the address, an app password). With neither set, development prints the code in the server terminal; in production sign-up fails |
| `SEED_ADMIN_NAME` / `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | for seed | The superuser account. It is promoted (or created) on every server start; the password is never logged |

The server refuses to start and lists what is missing if a required variable is not set. Never commit `.env`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start with auto-reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server |
| `npm run typecheck` | Type-check without building |
| `npm run db:migrate` | Rename old collections (`memberships` → `residents`), create collections, apply database validators, sync indexes, fill in residence owners and mark older categories as shared (safe to re-run) |
| `npm test` | Run the API tests in `test/` against a throwaway in-memory MongoDB (never touches Atlas, Cloudinary or email) |
| `npm run seed` | Add default categories and the superuser; if they exist, sync the password with `.env` (safe to re-run) |

## Project structure

```
src/
  config/        env validation, database, Cloudinary
  constants/     roles, statuses, residence and other limits (served to the frontend via /api/meta)
  models/        User, Residence, Resident, Report, Category, Vote, Comment, StatusHistory, EmailCode (Mongoose schemas)
  services/      business rules and all database access (transactions live here)
  db/            MongoDB $jsonSchema validators
  middleware/    auth (JWT, superuser, residence roles), photo upload, error handling
  controllers/   HTTP layer: validate input, call a service, send the response
  routes/        URL → controller mapping
  scripts/       migrate + seed scripts
  app.ts         Express app
  server.ts      entry point
```

## Deploy to Render

1. New **Web Service** → connect this repository.
2. Root directory `backend` · Build command: `npm ci --include=dev && npm run build` · Start command: `npm start` · Health check path `/api/health`
3. Add the environment variables above (set `NODE_ENV=production`, `MONGOMS_DISABLE_POSTINSTALL=1`, and put your Vercel URL in `CLIENT_URLS`).
4. Run `npm run db:migrate` and `npm run seed` once locally against the Atlas database (same `MONGODB_URI`).
5. So only tested code goes live: in Render's *Settings*, set **Auto-Deploy** to *Off* and copy the **Deploy Hook** URL. In GitHub, add it under *Settings → Secrets and variables → Actions* as `RENDER_DEPLOY_HOOK`. The CI workflow calls it once the tests on `main` pass.

Free Render services sleep when idle; open `/api/health` a minute before a demo.
