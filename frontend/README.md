# EcoTrack – Frontend

Web client for EcoTrack, the environmental issue reporting platform. Everyone belongs to a residence, and reports are shared within it.

**Stack:** React 19, Vite, TypeScript, Tailwind CSS v4, React Router, Axios.

## Requirements

- Node.js 20 or newer
- The EcoTrack backend running locally or deployed (see the backend repository)

## Run locally

```bash
npm install
cp .env.example .env    # point VITE_API_URL at your backend
npm run dev             # http://localhost:5173
```

Make sure the backend's `CLIENT_URLS` includes `http://localhost:5173`, or the browser will block requests (CORS).

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | yes | Backend base URL including `/api`, e.g. `http://localhost:5000/api` |
| `VITE_APP_NAME` | no | App name shown in the header and browser tab (default `EcoTrack`) |

Vite bakes these in at build time, so set them in Vercel before deploying. Never commit `.env`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |
| `npm test` | Run the component and page tests in `test/` (jsdom, no server needed) |

## Project structure

```
src/
  config/      reads environment variables
  lib/         Axios client (adds the token, handles 401s), token storage
  services/    one function per API endpoint
  context/     AuthProvider (current user), MetaProvider (statuses, limits from the API)
  hooks/       useAuth, useMeta
  routes/      router, route paths, guards (logged in, has a residence, residence admin, superuser)
  layouts/     page shell (header, nav)
  pages/       one component per page (welcome/ is the first-open intro; residence/, review/ and console/ hold the residence, admin and superuser screens)
  types/       TypeScript types for API data
```

Statuses, their labels, upload limits and categories all come from the API (`/api/meta`, `/api/categories`), so nothing is duplicated in the frontend.

## Deploy to Vercel

1. Import this repository in Vercel (framework preset: Vite).
2. Add `VITE_API_URL` = `https://<your-render-service>.onrender.com/api`.
3. Deploy, then add the Vercel URL to the backend's `CLIENT_URLS`.

`vercel.json` rewrites all paths to `index.html` so page refreshes on routes like `/reports/123` work.
