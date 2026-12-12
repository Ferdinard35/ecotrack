# EcoTrack database design

MongoDB Atlas, accessed through Mongoose. Eight collections:

| Collection | Holds | References |
|---|---|---|
| `users` | name, email, bcrypt password hash, `systemRole` (`user` / `superuser`) | – |
| `residences` | name, `nameKey`, slug, description, GeoJSON centre, radius, invite code, verified flag | `createdBy` → users |
| `residents` | a user's role (`owner` / `admin` / `resident`) and status (`active` / `pending` / `removed` / `left`) in a residence | `user` → users, `residence` → residences |
| `categories` | name, slug, description, icon, active flag, `status` (`approved` / `pending`). `residence: null` means shared by every residence; otherwise it belongs to that one residence | `residence` → residences, `createdBy` → users |
| `reports` | title, description, location, photo, current status, cached counts | `residence`, `category`, `reporter` |
| `votes` | one row per (user, report) upvote | `residence`, `user`, `report` |
| `comments` | comment text | `residence`, `report`, `author` |
| `statushistories` | every status change and progress note | `residence`, `report`, `changedBy` |

Roles live in `residents`, not on the user, because they belong to the pairing of a user and a residence. The user's own position is never stored: "near you" and "inside the radius" checks use it for one request and throw it away.

## 1. Normalization

- Every fact lives in one place. A report stores the **id** of its category and reporter, not copies of their names, so renaming a category or user updates everywhere at once.
- Many-to-many data gets its own collection: upvotes are a `votes` collection (user ↔ report), not an array inside reports or users. The same goes for comments and status history.
- **Deliberate, controlled denormalization** (for speed, see section 5):
  - `reports.upvoteCount` and `reports.commentCount` are cached counts of `votes` and `comments`.
  - `reports.status` is a copy of the latest `statushistories` entry.

  Whether a report is hidden is **not** stored on the report: it's hidden while its category's `status` is `pending`, so approving one category opens all its reports at once.

  These copies are only ever written **inside the same transaction** as the row they summarise, so they can't drift apart.

## 2. Data integrity & constraints

Rules are enforced in three layers. A bad write has to get past all of them.

1. **API validation** (Zod, in `src/controllers`): types, lengths, allowed values and ObjectId format, with friendly error messages.
2. **Mongoose schemas** (`src/models`): required fields, enums, min/max lengths, regex patterns, and `strict: 'throw'` for unknown fields. Some fields can never change once written (`immutable`): `reporter`, a vote's user and report, a comment's author and report, and every history field.
3. **MongoDB `$jsonSchema` validators** (`src/db/validators.ts`, applied by `npm run db:migrate`). The database itself rejects invalid documents, even ones written outside this API. One example: a `users.password` that isn't a bcrypt hash is refused.

Constraints:

| Constraint | How |
|---|---|
| Unique email | Unique index on `users.email` (stored lower-case, so case-insensitive) |
| Unique category name, ignoring case | Unique index on `categories (residence, name)` with collation strength 2, plus `(residence, slug)`. The API also stops a residence reusing a shared name |
| One upvote per user per report | Unique compound index on `votes (user, report)` |
| Each residence exists once | Unique index `unique_residence_name` on `residences.nameKey` (name lower-cased, spaces and punctuation removed). The API also refuses near-identical names (1–2 typos) and centres within 200 m of an existing one |
| Unique slug and invite code | Unique indexes on `residences.slug` and `residences.inviteCode` |
| One resident row per user per residence | Unique index on `residents (user, residence)` |
| Every residence has exactly one owner | `residences.owner` is required by the validator, so a residence can't be saved without one. Partial unique index `one_owner_per_residence` on `residents.residence` where `role = "owner"` and `status = "active"` stops a second owner. Both change together in one transaction (`src/services/ownership.ts`); the owner can't leave, be removed or be demoted without naming a new owner, and if the platform account owned a residence it is handed to the longest-serving admin (then resident) first |
| Sign-up codes | `emailcodes`: one row per user (unique index), only an HMAC of the code, a TTL index deletes it when it expires, and it dies after 5 wrong tries |
| One active residence per user | Partial unique index `one_active_residence_per_user` on `residents.user` where `status = "active"` |
| Records stay in their residence | `residence` is required and `immutable` on reports, votes, comments and history; every query filters on the caller's residence |
| Suggested categories | A new category typed while reporting is saved as `pending` in that residence. Its reports can't be upvoted, commented on or moved through statuses until the owner approves it. Turning it down moves its reports to a real category and deletes it in one transaction |
| No dangling references | Reports must point at an existing, active category that is shared or belongs to their residence. A category used by reports can't be deleted (hide it instead). Deleting a report deletes its votes, comments and history in one transaction. |
| Valid status workflow | `STATUS_TRANSITIONS` in `src/constants`, e.g. Pending → Resolved is refused |
| Audit trail can't be edited | `statushistories` blocks every update operation; entries are append-only |
| Atomic multi-document writes | `withTransaction()` in `src/config/db.ts` for: create report + first history entry; vote + count; comment + count; status change + history entry; cascade delete; create residence + owner resident row (+ `residences.owner`); report + suggested category; turning a suggestion down (move reports + delete); confirm an email by hand (flag + drop codes); transfer ownership; assign a new owner from the console (old owner becomes admin); delete residence with everything in it (also when the only resident closes it) |
| Durable writes | Write concern `majority` |

### Renaming `memberships` to `residents`

People in a residence are called residents everywhere, so the collection was renamed. `npm run db:migrate` renames it in place (data and ids kept), re-applies the validator and indexes, and marks older categories as shared and approved. It refuses to run if both collections hold data, so nothing is merged by accident.

## 3. Data independence & abstraction

```
routes  →  controllers  →  services  →  models  →  MongoDB
(URLs)     (HTTP + input    (business    (schema)
            validation)      rules, DB)
```

- **Controllers** know about HTTP but not about MongoDB.
- **Services** (`src/services`) hold all database logic and rules. Swapping the storage layer, or reusing the logic from a script or another app, only touches this layer.
- **Models** describe the shape of the data. The **migration script** (`npm run db:migrate`) creates collections, validators and indexes separately from the running app, so the schema can change without editing application code paths.
- The API never exposes internal fields: password hashes and `tokenVersion` are `select: false`, `__v` is turned off, and related documents are populated with only the fields a client needs (`name`, `slug`, `icon`...).
- The frontend reads statuses, labels, limits and the status workflow from `GET /api/meta` instead of hard-coding them.

## 4. Security & access control

- **Authentication:** passwords hashed with bcrypt and never returned. JWTs are signed with HS256, and the algorithm is pinned on verify.
- **Sessions can be revoked:** each user has a `tokenVersion`. Changing the password bumps it, so every older token stops working at once.
- **Authorisation (role-based, enforced by `requireAuth`, `requireResidence`, `requireResidenceRole` and `requireSuperuser`):**
  - Residents can edit or delete only their own reports and comments, and not once a report is resolved.
  - Residence admins change statuses, add notes, approve join requests and remove residents.
  - The residence owner also renames the residence, manages admins, transfers ownership, approves suggested categories and adds the residence's own. Nobody can remove the owner. An owner who is the only resident can close the residence (type its name), which deletes it.
  - The superuser (`SEED_ADMIN_EMAIL`, set on every server start) manages the whole platform: verifies or deletes residences, assigns owners and admins, approves or removes residents, manages the shared categories, and can confirm an account's email by hand when the code never arrives. It never lives in a residence. Join and create calls refuse it, and any resident row it has is removed on startup.
  - Roles are re-read from the database on every request (the token only holds the user id), so a removed resident loses access at once.
  - Sign-up can never set a role.
- **Tenant isolation:** a report, comment or vote from another residence answers `404`, so ids from other residences reveal nothing.
- **Injection protection:** `sanitizeFilter` turns any `$` operator hidden in user input into a plain value. The few operators the app builds itself are explicitly marked `trusted()`. `strictQuery` drops unknown filter fields, and regex input is escaped.
- **Abuse limits:** 300 requests per 15 min per IP overall. Log in and sign up allow 20 failed attempts per 15 min. Request bodies are limited to 100 kB and photos to 5 MB, image types only.
- **Transport and headers:** Helmet security headers and a CORS allow-list (`CLIENT_URLS`).
- **Secrets:** only in environment variables, and `.env` is git-ignored.
- **Database user (least privilege):** in Atlas, give the app's database user the `readWrite` role on the `ecotrack` database only. Run `db:migrate` with a user that also has `dbAdmin`, since applying validators needs `collMod`.

## 5. Performance & workload design

Indexes match the queries the app actually runs:

| Query | Index |
|---|---|
| Newest / oldest reports in a residence | `reports { residence: 1, createdAt: -1 }` |
| Most upvoted (default ranking) | `reports { residence: 1, upvoteCount: -1, createdAt: -1 }` |
| Filter by status, "needs review" queue | `reports { residence: 1, status: 1, createdAt: -1 }` |
| Filter by category (and status) | `reports { residence: 1, category: 1, status: 1, createdAt: -1 }` |
| Residences near me, duplicate check | `residences { location: "2dsphere" }` |
| Unverified residences in the console | `residences { verified: 1, createdAt: -1 }` |
| Residents and join requests of a residence | `residents { residence: 1, status: 1, role: 1 }` |
| Categories a residence can pick, suggestions waiting | `categories { residence: 1, status: 1 }` |
| Cascade delete of a residence | `{ residence: 1 }` on votes, comments and statushistories |
| My reports | `reports { reporter: 1, createdAt: -1 }` |
| Which reports have I upvoted? | `votes { user: 1, report: 1 }` (also the uniqueness rule) |
| A report's comments, in order | `comments { report: 1, createdAt: 1 }` |
| A report's timeline | `statushistories { report: 1, createdAt: 1 }` |
| Login | `users { email: 1 }` |

Other choices:

- **Cached counts** (`upvoteCount`, `commentCount`) let lists sort by popularity without counting votes on every request.
- **Pagination everywhere:** report lists max 50 per page and comments max 100.
- **Read-only queries use `.lean()`** (plain objects, no Mongoose overhead) and fetch list items and the total count in parallel.
- **No N+1 queries:** "have I upvoted these?" is a single `$in` query per page.
- **Stats are computed by MongoDB aggregation**, not in JavaScript.
- **Responses are gzip-compressed.**
- **Connection pool** size is configurable (`DB_MAX_POOL_SIZE`).
- **Indexes are built by the migration in production** (`autoIndex` off), so startup isn't slowed down and index builds are deliberate.
- **Known trade-off:** search uses a case-insensitive "contains" match, which can't use an index. That's fine at the size of one residence; a MongoDB Atlas Search index would be the next step for a larger dataset.
