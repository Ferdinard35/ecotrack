# EcoTrack

EcoTrack lets the people of a residence (a hall, hostel, estate or neighbourhood) report environmental problems such as overflowing bins, blocked drains and illegal dumping. Neighbours upvote what matters most, and the residence's admins move each report from Pending to Resolved. Every residence is its own space: you only see reports from the residence you belong to.

DCIT323 final project.

| Folder | What it is | Stack |
|---|---|---|
| [frontend/](frontend/) | The web app | React 19, Vite, TypeScript, Tailwind CSS, React Router |
| [backend/](backend/) | The REST API | Express 5, TypeScript, MongoDB Atlas (Mongoose), JWT, Cloudinary, Nodemailer, Zod |

More detail: [backend/API.md](backend/API.md) (every endpoint) · [backend/DATABASE.md](backend/DATABASE.md) (database design and constraints) · [backend/README.md](backend/README.md) · [frontend/README.md](frontend/README.md)

## Who can do what

| Who | Can |
|---|---|
| Resident | Report issues with a photo (camera or upload), upvote, comment, edit their own reports until resolved |
| Residence admin | + move reports through the status workflow, approve join requests, remove residents, share the invite link |
| Residence owner | + edit the residence, make members admins, transfer ownership. Every residence always has exactly one owner |
| Platform account | Belongs to no residence. Verifies and deletes residences, manages their members, manages all accounts (suspend, restore, delete) and the report categories |

New accounts confirm their email with a 6-digit code before they can log in.

## Run it locally

You need Node.js 20+, a MongoDB Atlas cluster, and optionally Cloudinary (photos) and an SMTP account (sign-up emails).

```bash
# API, http://localhost:5000
cd backend
npm install
cp .env.example .env      # fill in the values, see backend/README.md
npm run db:migrate        # collections, validators, indexes
npm run seed              # report categories + the platform account from .env
npm run dev

# web app, http://localhost:5173 (second terminal)
cd frontend
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:5000/api
npm run dev
```

Without SMTP settings, the sign-up code is printed in the backend terminal instead of being emailed.

## Tests

```bash
cd backend && npm test     # API tests on a throwaway in-memory MongoDB
cd frontend && npm test    # page and component tests in jsdom
```

Neither suite touches Atlas, Cloudinary or email.

## Deploy

The API goes on **Render**, the web app on **Vercel**, the data stays on **MongoDB Atlas**. Both services deploy from a GitHub repository.

### 1. Before you start

- **Atlas**: under *Network Access* allow `0.0.0.0/0` (Render's IP addresses change).
- **Database**: from your machine, with `backend/.env` pointing at the Atlas cluster, run once:
  ```bash
  cd backend
  npm run db:migrate
  npm run seed
  ```
  Both are safe to run again after every update.
- **Email**: create an SMTP login. With Gmail: turn on 2-Step Verification, then *Google Account → Security → App passwords*.
- **GitHub**: push the project. `.env` files are ignored by git; never commit them.

### 2. Backend on Render

1. *New → Web Service*, connect the repository.
2. **Root directory** `backend` · **Runtime** Node.
3. **Build command** `npm ci --include=dev && npm run build`
   (TypeScript is a dev dependency, so it has to be installed for the build.)
4. **Start command** `npm start`
5. **Health check path** `/api/health`
6. **Environment variables** (copy the values from your `backend/.env`):

   | Variable | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | Atlas connection string |
   | `JWT_SECRET` | a long random string (48+ characters) |
   | `JWT_EXPIRES_IN` | `30d` |
   | `CLIENT_URLS` | your Vercel URL, e.g. `https://ecotrack.vercel.app` (fill in after step 3; comma-separate several) |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | from Cloudinary |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | your SMTP login, e.g. `smtp.gmail.com`, `587` |
   | `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | the platform account, same as local |
   | `MONGOMS_DISABLE_POSTINSTALL` | `1` (stops the test database binary downloading during the build) |

   Leave `PORT` unset, Render provides it. Leave `DNS_SERVERS` unset unless the logs show `querySrv ECONNREFUSED`.
7. Deploy, then open `https://<your-service>.onrender.com/api/health`. You should see `{"status":"ok","db":"connected"}`.

### 3. Frontend on Vercel

1. *Add New → Project*, import the repository.
2. **Root directory** `frontend` · **Framework preset** Vite (build `npm run build`, output `dist`).
3. **Environment variable** `VITE_API_URL` = `https://<your-service>.onrender.com/api`
4. Deploy. `vercel.json` already sends every path to the app, so refreshing `/reports/123` works.

### 4. Connect the two

1. Put the Vercel URL in Render's `CLIENT_URLS` (no trailing slash) and save. Render redeploys.
2. Open the Vercel URL: the intro screen should play.

### 5. Check it end to end

1. Sign up with a real email and confirm the code arrives (check spam too).
2. Create a residence, take a photo with your phone and file a report (the camera needs HTTPS, which Vercel provides).
3. Join from a second account with the invite link, upvote and comment.
4. Log in as the platform account: the residence appears under *Residences*, the new people under *Accounts*.

### Keeping the server awake

Render's free plan puts the API to sleep after 15 minutes with no visitors, and the first request then waits up to a minute. Two things handle this:

- **The app explains the wait.** Before loading, it checks `/api/health`. If the server is asleep, people see *Waking up EcoTrack* with a timer, and the app opens by itself once the server answers. No error messages, no refreshing.
- **A pinger stops it sleeping.** Use one, or both:
  - **UptimeRobot** (free, most reliable): add an HTTP(s) monitor for `https://<your-service>.onrender.com/api/health`, every 5 minutes. It also emails you if the API goes down.
  - **GitHub Actions**: [.github/workflows/keep-awake.yml](.github/workflows/keep-awake.yml) pings every 10 minutes. In the repository go to *Settings → Secrets and variables → Actions → Variables* and add `HEALTH_URL` with the same address. GitHub can delay scheduled runs and pauses them after 60 days without commits, so treat it as a backup.

One always-awake service fits inside Render's 750 free hours a month. `/api/health` doesn't query the database, isn't rate limited and isn't written to the request log, so pinging it costs nothing.

### If something goes wrong

| Symptom | Likely cause |
|---|---|
| Web app shows *Can’t reach EcoTrack* after two minutes | `VITE_API_URL` is wrong, or the Render service failed to start (check its logs) |
| Browser console shows a CORS error | The Vercel URL isn't in `CLIENT_URLS` exactly (https, no trailing slash) |
| Sign-up says the email couldn't be sent | SMTP variables missing or wrong. If the logs show a timeout on port 587, the host may block that port; use a provider that offers port 2525 (e.g. Brevo or Mailtrap) |
| Render build fails with `tsc: not found` | The build command is missing `--include=dev` |
| `MongoServerSelectionError` in the logs | Atlas *Network Access* doesn't allow `0.0.0.0/0`, or `MONGODB_URI` is wrong |
| Photos don't upload | Cloudinary variables missing; the rest of the app keeps working |
| Platform account can't log in | `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` on Render differ from what you expect; they are applied every time the server starts |

### Updating later

Push to GitHub and both services redeploy on their own. If the update changes the database (new collections, validators or indexes), run `npm run db:migrate` once from `backend/`.
