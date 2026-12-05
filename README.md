# FINDIT

**Smart Campus Lost & Found Management System.** *Find. Report. Reclaim.*

FINDIT is a connected system that helps campus users report lost and found items, discover likely matches, prove ownership through an administrator-verified claim, and recover property through an authorised handover. It has three parts that all share one REST API:

| Part | Technology | State |
|---|---|---|
| **Backend API** | Node.js, Express, MongoDB, JWT | Foundation, database, accounts and login, lost and found reporting, and browse and search (see below) |
| **Mobile app** | React Native, Expo Go | Stages 7 and 8: Welcome, Login, Register, Home, Search, report details, report and edit forms, My reports, Profile, Edit profile and Change password, talking to the real server (built and tested in the cloud; not yet tried on the owner's phone) |
| **Admin dashboard** | React, Vite | Not started (Stage 12) |

## Current status

**Stages 1 to 6 of 20 are complete and verified. Stage 7 (the mobile app) is under way: checkpoint 7a has been opened on the owner's phone in Expo Go. Checkpoint 7b (search, report details, report forms, My reports) and Stage 8 (the app talks to the real server) are built and tested in the cloud, and waiting to be tried on the owner's laptop and phone.**

What exists and is tested:
- The backend connects to MongoDB and answers `GET /api/v1/health` (including whether the database is connected).
- Security headers and a CORS allow-list are in place.
- Unknown URLs and malformed requests get clean, standard JSON error replies.
- Bad settings and database problems stop the server with a plain-English explanation, never showing the password.
- 581 automated tests pass (240 of them need a real database; see the setup guide).
- The connection to a real **MongoDB Atlas** cluster has been verified from the owner's laptop.
- **Accounts and login (Stage 4):** sign-up, login, profile and password change; login tokens; roles (nobody can make themselves an administrator); a safe script for the first administrator; password-guessing protection. A Postman collection in `documentation/postman` lets you try it by clicking.
- **Lost and found reports (Stage 5):** report a lost or found item (the campus place is chosen as a zone plus a detail, such as which hall); see your own reports; edit and close them. Private details are visible only to the reporter and to administrators.
- **Browse and search (Stage 6):** a public list of everyone's active reports with keyword search (partial words work), filters, sorting and paging. Closed reports and private details never appear, and search text is treated as plain text, never as a pattern.

- **Photos (Stage 9) and the small admin dashboard (Stage 12):** built and tested in the cloud. The owner reported that photo upload and the dashboard work on their laptop (no detail given); the phone-side photo display is not yet seen by the owner (the dashboard: sign in as an administrator, see the numbers, close or reopen a report, suspend or reactivate an account).
- **Claims, small version (Stage 11, D-051):** a person taps **This is mine** on someone else's found report and sends a reason plus private proof; an administrator compares it with the finder's private details in the dashboard's **Claims** page and approves (with a pickup note) or rejects (with a reason); the claimant sees the answer in **My claims** and can withdraw while it waits. Built and tested in the cloud (automated tests, a real database, and a real browser), **not yet tried on the owner's phone or laptop**. Not built: the handover step after approval, notifications and automatic matching.

Everything else (the handover step, notifications, matching) is **planned, not built**. The honest, always-current record is [documentation/IMPLEMENTATION_STATUS.md](documentation/IMPLEMENTATION_STATUS.md).

## Repository layout

```text
FINDIT/
├── backend/          Node + Express API (started in Stage 2)
├── mobile-app/       React Native + Expo Go app (started in Stage 7)
├── admin-dashboard/  React + Vite website for administrators (Stage 12)
├── documentation/    Requirements, architecture, API contract, security plan, test plan...
├── README.md
└── .gitignore
```

`mobile-app/` (started in Stage 7) was created by Expo's tool; `admin-dashboard/` (Stage 12) is a small React + Vite website, run as described in [documentation/SETUP_GUIDE.md](documentation/SETUP_GUIDE.md) Part 11.

## Run the backend

You need **Node.js 22 or 24**, **Git** and a free **MongoDB Atlas** database. Follow [documentation/SETUP_GUIDE.md](documentation/SETUP_GUIDE.md): Part 2 installs and tests the backend, Part 3 creates the database and runs the server.

In short, once the database is set up (inside `backend/`):

```bash
npm ci
npm run check:db
npm run dev
```

Then open <http://localhost:4000/api/v1/health>. You should see `"database":"connected"`. Part 4 of the guide creates your first administrator, and Part 5 tries the API with Postman.

Run the tests with `npm test`.

## Run the mobile app

See [documentation/SETUP_GUIDE.md](documentation/SETUP_GUIDE.md) Part 8. In short (inside `mobile-app/`): `npm ci`, then `npx expo start`, then scan the QR code with Expo Go on an Android phone. From Stage 8 the app needs the server running (Part 9 of the guide).

## Documentation

Start at [documentation/README.md](documentation/README.md).

## Security reminder

Never commit `.env` files, passwords, keys, real personal data or private claim evidence. The `.gitignore` is set up to help, but it is not a substitute for care. See [documentation/SECURITY_PLAN.md](documentation/SECURITY_PLAN.md).
