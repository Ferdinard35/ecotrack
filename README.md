# EcoTrack

EcoTrack is a place for the people who live together (in a hall, hostel, estate or neighbourhood) to report the environmental problems around them and see them get fixed.

An overflowing bin, a blocked drain, a pile of illegally dumped rubbish: someone takes a photo, files a report, and everyone in the residence can see it. Neighbours upvote the reports that matter most, so the people in charge know what to deal with first. Each report then moves through a clear set of stages until it's resolved, and everyone can follow along.

## How it works

**Residences.** Everything happens inside a residence. Anyone can create one and becomes its owner. Other people join with the residence's invite link, or ask to join and wait for an admin to let them in. You only ever see the reports from the residence you belong to.

**Reports.** A report has a title, a description, a category (waste, drainage and so on), where in the residence it is, and a photo taken with the phone camera or uploaded. The person who filed it can edit it until it's resolved.

**Categories.** Every residence gets a standard set of categories. If none fits, a resident can suggest a new one while filing the report. The report stays hidden from everyone else until the residence owner approves the category; if the owner turns it down, the report moves to a category that does fit. Owners can also add categories of their own, which only their residence sees.

**Upvotes and comments.** Residents upvote reports to push them up the list and comment to add detail ("it's worse since the rain"). The list can be sorted by newest, oldest or most upvoted.

**Status.** A new report starts as **Pending**. An admin confirms it (**Verified**), marks the work as started (**In progress**) and finally **Resolved**, or turns it down as **Rejected** if it's invalid or a duplicate. Reports can go back a step too: a resolved problem that returns is reopened, and a rejected report can be reconsidered. Each change is recorded with who made it and when, so a report carries its full history.

**Accounts.** You sign up with your email and confirm it with a 6-digit code sent to your inbox before you can log in. If the code never arrives, the platform account can confirm the email by hand.

**First open.** The first time the app opens in a browser it plays a short intro, then goes to the log-in page. After that it goes straight to log in (or home, if you're already signed in).

## Who can do what

| Role | What they can do |
| --- | --- |
| Resident | File reports, upvote, comment, edit their own reports |
| Admin | Everything a resident can, plus move reports through the stages, approve people who ask to join, remove residents and share the invite link |
| Owner | Everything an admin can, plus edit the residence, approve suggested categories and add its own, promote residents to admin and hand ownership to someone else. A residence always has exactly one owner; if the owner's account is removed, ownership passes to the longest-serving admin, or to a resident if there are no admins. An owner who is the only resident left can close the residence and leave |

Above the residences sits a platform account that belongs to none of them. It verifies new residences, looks after the shared list of report categories, confirms emails by hand when a code doesn't arrive, and can suspend, restore or delete user accounts.

## What it's built with

| Part | Stack |
| --- | --- |
| [frontend/](frontend/) | React 19, Vite, TypeScript, Tailwind CSS, React Router |
| [backend/](backend/) | Express 5, TypeScript, MongoDB Atlas with Mongoose, JWT, Zod |
| Services | Cloudinary for photos, Brevo's email API for the sign-up codes |

The web app works on phones as well as desktops, and the camera works straight from the browser.

The database holds its own rules, not just the code: every collection has a schema validator, and unique indexes guarantee things like one owner per residence and one active residence per person. Passwords are hashed, sign-up codes are stored as hashes and expire after 15 minutes, and every request re-checks the account so a suspended user is locked out straight away.

## More detail

- [backend/API.md](backend/API.md): every endpoint
- [backend/DATABASE.md](backend/DATABASE.md): collections, relationships and constraints
- [backend/README.md](backend/README.md) and [frontend/README.md](frontend/README.md): running each part locally and the tests
