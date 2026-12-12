# EcoTrack API

Base URL: `http://localhost:5000/api` locally, or `https://<render-service>.onrender.com/api` in production.

- Bodies are JSON unless marked **multipart** (report create/update, which accept a photo).
- Send the token as `Authorization: Bearer <token>`.
- **Auth** column:
  - `No`: public.
  - `Yes`: any logged-in user.
  - `Member`: logged in and an active member of a residence. Everything is scoped to that residence; a report from another residence is a `404`.
  - `Admin`: owner or admin of the current residence.
  - `Owner`: owner of the current residence.
  - `Superuser`: the platform superuser (`SEED_ADMIN_EMAIL`).

## Errors

Every error has the same shape:

```json
{ "message": "Validation failed", "details": { "title": "Title is too short" } }
```

Common codes:

- 400: invalid input.
- 401: not logged in, or the token expired.
- 403: not allowed. A logged-in user with no residence gets `details.code = "NO_RESIDENCE"`.
- 404: not found.
- 409: conflict, e.g. a duplicate email or residence, already upvoted, report locked, or a status change that isn't allowed.
- 429: too many requests.
- 503: photo uploads aren't configured.

A duplicate residence returns `409` with `details = { code: "DUPLICATE_RESIDENCE", duplicates: ResidenceListItem[] }`.

## Objects

**User**: `{ _id, name, email, systemRole: "user" | "superuser", createdAt }`

**Session**: returned by sign up, log in, `/auth/me` and every join or leave call:

```json
{
  "membership": { "_id": "...", "role": "owner" | "admin" | "resident", "joinedAt": "...",
                  "residence": { "_id", "name", "slug", "description", "verified", "radiusMeters", "inviteCode?" } } | null,
  "pendingRequest": { "_id": "...", "requestedAt": "...", "residence": { ... } } | null
}
```
`inviteCode` is only sent to the residence's owner and admins.

**ResidenceListItem**: `{ _id, name, slug, description, verified, radiusMeters, location: { lng, lat }, memberCount, distanceMeters?, inside?, reasons? }`

**Report**:

```json
{
  "_id": "...", "title": "Blocked gutter behind the hostel",
  "description": "...", "location": "Back entrance",
  "category": { "_id": "...", "name": "Blocked Drainage", "slug": "blocked-drainage", "icon": "drain" },
  "photo": { "url": "https://res.cloudinary.com/...", "publicId": "Ecotrack/<residence-slug>/abc" } | null,
  "status": "pending" | "verified" | "in_progress" | "resolved" | "rejected",
  "reporter": { "_id": "...", "name": "Ama" },
  "upvoteCount": 4, "commentCount": 2, "hasUpvoted": false,
  "createdAt": "...", "updatedAt": "..."
}
```

**Comment**: `{ _id, report, author: { _id, name, role }, body, createdAt, updatedAt }`. Here `role` is the author's role in the residence.

**StatusHistory entry**: `{ _id, report, fromStatus | null, toStatus, note, changedBy: { _id, name }, createdAt }`

**Paginated list**: `{ items: [...], page, limit, total, totalPages }`

---

## System

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/health` | No | `200 { status: "ok", db: "connected" }`, or `503` if the DB is down |
| GET | `/meta` | No | `200 { statuses, lockedStatuses, openStatuses, statusTransitions, sorts, systemRoles, residenceRoles, residence: { nameMin, nameMax, descriptionMax, radiusMin, radiusMax, radiusDefault, duplicateDistance, nearbyDistance, inviteCodeLength }, limits, upload }` |
| GET | `/stats` | Member | `200 { total, byStatus, byCategory: [{ _id, name, slug, icon, count, open }] }` for the current residence |

## Auth

| Method | Path | Auth | Request body | Response |
|---|---|---|---|---|
| POST | `/auth/register` | No | `{ name, email, password }` | `201 { verificationRequired: true, email }` and a 6-digit code is emailed; `409` if the email exists; `503` if the email couldn't be sent (the account is not kept) |
| POST | `/auth/verify-email` | No | `{ email, code }` | `200 { token, user, ...Session }`; `400` wrong or expired code; `429` after 5 wrong tries; `409` already confirmed |
| POST | `/auth/resend-code` | No | `{ email }` | `200 { ok: true }` whether or not the email exists; `429` within 60 s of the last code |
| POST | `/auth/login` | No | `{ email, password }` | `200 { token, user, ...Session }`; `403` with `details.code = "EMAIL_NOT_VERIFIED"` until the email is confirmed |
| GET | `/auth/me` | Yes | – | `200 { user, ...Session }` |
| POST | `/auth/logout` | Yes | – | `204` |
| PATCH | `/auth/password` | Yes | `{ currentPassword, newPassword }` | `200 { token, user, ...Session }`; other sessions are signed out |

Codes last 15 minutes and are stored only as an HMAC. A token is never issued before the email is confirmed.

The JWT only holds the user id and a token version. The system role and residence role are re-read from the database on every request.

## Finding, creating and joining residences

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/residences/invite/:code` | No | – | `200 { residence: ResidenceListItem }` (invite preview) |
| GET | `/residences/nearby` | Yes | Query `lng`, `lat` (used once, never stored) | `200 { items }` nearest first, within 10 km, with `distanceMeters` and `inside` |
| GET | `/residences/search` | Yes | Query `q` | `200 { items }` |
| POST | `/residences/check-duplicates` | Yes | `{ name, lng?, lat? }` | `200 { items }` with `reasons: ["nearby" \| "similar name"]` |
| POST | `/residences` | Yes | `{ name, description?, lng, lat, radiusMeters }` | `201 Session`; the creator is the owner. `409 DUPLICATE_RESIDENCE` if the same name (ignoring case and spaces, 1–2 typos) or a centre within 200 m already exists |
| POST | `/residences/join` | Yes | `{ code }` | `200 Session`, joined as resident. `409` if already in a residence |
| POST | `/residences/:id/join` | Yes | `{ lng?, lat? }` | `200 { joined, ...Session }`. Inside the radius: joined now. Otherwise, or with no location: a pending request |
| DELETE | `/residences/requests/mine` | Yes | – | `200 Session` (cancels your pending request) |

A user has at most one active membership. The superuser manages the platform and never belongs to a residence, so these calls return `403` for that account.

## The current residence

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/residence` | Member | – | `200 { residence, role, memberCount, pendingCount }` |
| POST | `/residence/leave` | Member | – | `200 Session`; the owner gets `409` (transfer ownership first). Past reports stay |
| GET | `/residence/stats` | Admin | – | `200 { members, admins, pendingRequests, awaitingReview }` |
| POST | `/residence/invite` | Admin | – | `200 { inviteCode }`; the old link stops working |
| GET | `/residence/members` | Admin | – | `200 { items: [{ _id, role, joinedAt, user: { _id, name, email } }] }` |
| DELETE | `/residence/members/:membershipId` | Admin | – | `204`. Nobody can remove the owner; admins can only remove residents |
| GET | `/residence/requests` | Admin | – | `200 { items: [{ _id, requestedAt, user }] }` |
| POST | `/residence/requests/:id/approve` | Admin | – | `200` |
| POST | `/residence/requests/:id/reject` | Admin | – | `204` |
| PATCH | `/residence` | Owner | any of `{ name, description, radiusMeters }` | `200` current residence; renames are checked for duplicates |
| PATCH | `/residence/members/:id/role` | Owner | `{ role: "admin" \| "resident" }` | `200` |
| POST | `/residence/transfer` | Owner | `{ membershipId }` | `200`; the old owner becomes an admin |

## Superuser console

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/console/residences` | Superuser | Query `verified=true\|false`, `q`, `page` | paginated `[{ _id, name, slug, verified, createdAt, owner, memberCount, reportCount }]` |
| GET | `/console/residences/duplicates` | Superuser | – | `200 { items: [{ a, b, distanceMeters }] }` (centres under 200 m apart) |
| GET | `/console/residences/:id` | Superuser | – | `200 { residence, owner, admins, memberCount, reportCount, pendingCount, duplicates }` |
| PATCH | `/console/residences/:id` | Superuser | `{ verified }` | `200 { _id, verified }` |
| DELETE | `/console/residences/:id` | Superuser | `{ confirmName }` (must match the name) | `204`; deletes memberships, reports, votes, comments, history and Cloudinary photos |
| GET | `/console/residences/:id/members` | Superuser | – | `200 { members, requests }` |
| PATCH | `/console/residences/:id/members/:membershipId` | Superuser | `{ role: "owner" \| "admin" \| "resident" }` | `200`; a new owner turns the old one into an admin. `409` when demoting the owner directly (pick a new owner instead) |
| DELETE | `/console/residences/:id/members/:membershipId` | Superuser | – | `204`; the owner can't be removed |
| POST | `/console/residences/:id/requests/:membershipId/approve` | Superuser | – | `200` |
| POST | `/console/residences/:id/requests/:membershipId/reject` | Superuser | – | `204` |
| GET | `/console/categories/usage` | Superuser | – | `200 { total, byCategory: [{ _id, count, open }] }` across all residences |
| GET | `/console/accounts` | Superuser | Query `q` (name or email), `filter=all\|active\|suspended\|unconfirmed`, `page` | paginated `[{ _id, name, email, emailVerified, suspended, suspendedAt, createdAt, residence: { _id, name, role } \| null, reportCount }]`; the platform account itself is not listed |
| PATCH | `/console/accounts/:userId` | Superuser | `{ suspended: true \| false }` | `200`; a suspended account is signed out at once and login answers `403` with `details.code = "ACCOUNT_SUSPENDED"` |
| DELETE | `/console/accounts/:userId` | Superuser | `{ confirmEmail }` (must match the email) | `200 { reportsRemoved }`; deletes their reports (with votes, comments, history, photos), their upvotes and comments elsewhere (counts kept right) and memberships. An owned residence passes to the next member; `409` if they are its only member |

## Categories (shared by all residences)

| Method | Path | Auth | Request body | Response |
|---|---|---|---|---|
| GET | `/categories` | No | Query `all=true` (superuser only) includes hidden ones | `200 { items }` |
| POST | `/categories` | Superuser | `{ name, description?, icon?, isActive? }` | `201 { category }` |
| PATCH | `/categories/:id` | Superuser | any of `{ name, description, icon, isActive }` | `200 { category }` |
| DELETE | `/categories/:id` | Superuser | – | `204`; `409` if reports use it (hide it instead) |

## Reports

| Method | Path | Auth | Request | Response |
|---|---|---|---|---|
| GET | `/reports` | Member | Query `q`, `category`, `status`, `location`, `mine=true`, `sort` = `upvotes` (default: most upvoted, newest first on ties) \| `recent` \| `oldest`, `page`, `limit` (max 50) | paginated `Report[]` |
| GET | `/reports/:id` | Member | – | `200 { report }` |
| POST | `/reports` | Member | **multipart** `title`, `description`, `category`, `location`, `photo?` | `201 { report }`. The photo goes to `Ecotrack/<residence-slug>` |
| PATCH | `/reports/:id` | Member (reporter) | **multipart**, any field, `removePhoto=true` | `200 { report }`; `409` once resolved. A replaced photo is deleted from Cloudinary |
| DELETE | `/reports/:id` | Member (reporter) or Admin | – | `204`; deletes votes, comments, history and the photo |

## Upvotes, comments and status

| Method | Path | Auth | Request body | Response |
|---|---|---|---|---|
| POST | `/reports/:id/upvote` | Member | – | `201 { upvoteCount, hasUpvoted }`; `409` if already upvoted |
| DELETE | `/reports/:id/upvote` | Member | – | `200 { upvoteCount, hasUpvoted }` |
| GET | `/reports/:id/comments` | Member | Query `page`, `limit` | paginated `Comment[]` |
| POST | `/reports/:id/comments` | Member | `{ body }` | `201 { comment }` |
| PATCH | `/comments/:commentId` | Member (author) | `{ body }` | `200 { comment }` |
| DELETE | `/comments/:commentId` | Member (author) or Admin | – | `204` |
| GET | `/reports/:id/history` | Member | – | `200 { items }` |
| PATCH | `/reports/:id/status` | Admin | `{ status, note? }` | `200 { report, history }`; `409` if the move isn't allowed |
| POST | `/reports/:id/notes` | Admin | `{ note }` | `201 { history }` |
