**Last updated:** 2026-12-04 (demo data and the demo-day checklist, [DECISIONS.md](DECISIONS.md) D-048: built and tested in the container, **not yet followed on the owner's laptop and phones**; Stage 12, small admin dashboard: **built and tested in the container, including a run in a real browser against the real backend; not yet opened on the owner's laptop**, [DECISIONS.md](DECISIONS.md) D-047; Stage 9, photos: built and tested in the container, **real Cloudinary and the phone camera not yet tried**; plain-English comments added to every code file, [DECISIONS.md](DECISIONS.md) D-044; Stages 7b and 8 checked on the owner's laptop against Atlas; the phone check is pending; an optional web preview was added, which is not a phone check)

This file is the **single source of truth for what actually exists and has been verified**. Other documents describe the *design*. Only this one says what is *done*. Nothing is marked done until it has been run or tested, or its verification limitation is stated.

**Legend:** ⬜ Not started · 🟨 In progress · ✅ Done and verified · ⚠️ Done with a stated verification limitation

---

## 1. Summary

| | |
|---|---|
| **Current stage** | Stage 11 (claims, small version) is built and tested in the container (backend, phone app and dashboard); **it needs your laptop and phones** ([SETUP_GUIDE.md](SETUP_GUIDE.md) Part 12.6). Stage 12 (small admin dashboard) is built and tested in the container; **it needs the owner's laptop** (Part 11). Stage 9 (photos) **needs the owner's Cloudinary account and a phone**. The phone checks of Stages 7b and 8 are also still pending |
| **State** | ⚠️ **Stage 11 (claims, small version) is built and tested in the container only** (D-051). Backend: 581 backend tests with a real throwaway MongoDB (44 of them new for claims, and 2 for the demo clean-up: `seed:demo -- --remove` now also removes demo claims and reopens a real report that was waiting only on one), 9 deliberately planted bugs each caught for claims and 5 for the clean-up. Phone app: a claims API file, a claim form, **My claims**, a **This is mine** button on other people's found reports and a **My claims** button on Profile; 453 mobile tests (49 new), 14 deliberately planted bugs each caught, the Android bundle (2.6 MB) and the web bundle build, and the live check passes **23 of 23** against the real backend (it now includes a claim from start to finish, and a check that the pretend server's claim replies have the same fields as the real ones). Dashboard: a **Claims** page (waiting claims first, the claimant's proof beside the finder's private details, both people's contact details, **approve** with an optional pickup note, **reject** with a reason, a warning when other claims wait) and a **Claims waiting** card on the Overview; 53 dashboard tests (12 new), 12 deliberately planted bugs each caught, the production build works. **Real browser, in the container:** the dashboard against the real backend and a throwaway MongoDB (12 of 12 checks, on a clean database), and the app's web build at phone size (claim a found item, see it waiting, an administrator approves, the phone shows Approved with the pickup note). **Not yet tried on your laptop or phone.** ⚠️ **Stage 12 (small admin dashboard) is built and tested in the container only** (D-047). Backend: 505 backend tests with a real throwaway MongoDB, 13 deliberately planted bugs each caught. Dashboard (`admin-dashboard/`): 41 tests, 20 deliberately planted bugs each caught, the production build works, and a headless browser drove it against the real backend and a real MongoDB (21 of 21 checks). **Not yet opened on your laptop** ([SETUP_GUIDE.md](SETUP_GUIDE.md) Part 11). ⚠️ **Stage 9 (photos) is built and tested in the container only.** Backend: `POST /uploads/images` (5 MB limit, real JPEG/PNG/WebP checked from the file's first bytes, signed upload to Cloudinary with plain HTTPS), up to 3 photos on a report, only our own Cloudinary addresses accepted, a small copy of the first photo on list cards; 461 backend tests with a real throwaway MongoDB, 8 deliberately planted bugs each caught. App: a Photos part in the report form (Take photo, Choose from gallery, preview, remove), photos on cards and on the details screen; 402 mobile tests, 7 planted bugs each caught, the Android and web bundles build, and the live check still passes 22 of 22 (so the pretend server and the real server have the same shapes). **Not yet tried:** the real upload to Cloudinary (**needs your laptop** and your Cloudinary account: [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 10, then `npm run check:photos`) and the camera and gallery on a phone (**needs your phone**). ⚠️ **Stage 8 is verified in the container and on the owner's laptop, not yet on the phone.** Container: 387 mobile tests; the app's real API code run against the real backend and a real MongoDB, 22 of 22 checks; 44 deliberately planted bugs each caught; the app bundles and Expo's dev server serves it. **Laptop (2026-12-01, run by the laptop's Claude Code session):** 387 of 387 mobile tests, 269 backend tests passed (156 database tests skipped), `check:db` against Atlas, the real server on Atlas, and the live check **22 of 22 against the real server and Atlas**; Expo serves the app on the Wi-Fi address. **The phone has not yet reached the server through it** (steps in [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 9). ⚠️ **Stage 7, checkpoint 7b is built and verified in the container only** (293 mobile tests, 48 deliberately planted bugs each caught, the app bundles for Android, Expo's real development server serves it); **the 7b screens have not been opened on a phone** (steps in [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 8.4). ✅ **Stage 7, checkpoint 7a is verified:** in the container (111 mobile tests, 31 deliberately planted bugs each caught, the app bundles for Android, Expo's real development server serves it) **and on the owner's laptop and Android phone** (the 111 tests pass on the laptop; the app opened in Expo Go and the owner logged in and out; owner-reported). ✅ **Stages 1 to 6 are complete and verified.** Stage 6: in the container (425 automated tests, 30 deliberately planted bugs each caught, a live end-to-end run with Newman: 35 requests, 0 failed) **and on the owner's laptop against Atlas** (269 passed, 156 skipped, 0 failed; 14 PowerShell checks passed, run by a Claude Code session in VS Code and relayed by the owner; the Postman collection itself was not clicked through there). Stage 5: in the container (350 automated tests, 34 deliberately planted bugs each caught, a live end-to-end run with Newman) **and on the owner's laptop against Atlas** (the tests ran as 237 passed and 113 skipped, 0 failed; the new Postman requests and all 12 refusals gave their expected results, owner-reported). Stages 1 to 4: in the cloud container against a real MongoDB 8.0.17 (210 automated tests, 25 deliberately planted security bugs each caught, a live end-to-end run), **and on the owner's Windows laptop against a real MongoDB Atlas cluster** (tests, the first administrator, and every Postman request including the safety refusals) |
| **Next stage** | Pull the claims update on the laptop and try the claim flow with two phones and the dashboard ([SETUP_GUIDE.md](SETUP_GUIDE.md) Part 12.6); then record the rehearsal. Also: try the dashboard on the laptop; finish Stage 9 on the owner's laptop and phone; then example reports and a two-phone rehearsal for the presentation. **Open on the phone (owner-reported, 2026-12-03):** Expo Go loaded the app from the laptop, but signing in showed "The server took too long to answer", so the phone could not reach the backend on port 4000; the check is in [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 9.3 |
| **What works today** | **Stage 11 (claims, small version; built and tested in the container; not yet seen on a phone)**: on someone else's found report the app offers **This is mine**, a form with two boxes (why it is yours, and a private proof that only administrators read); **My claims** (Profile) lists your claims with their status (Waiting for review, Approved, Not approved, Withdrawn) and the administrator's note, and lets you withdraw a waiting claim; in the dashboard, **Claims** lets an administrator compare the proof with the finder's private details and approve (with an optional pickup note) or reject (with a reason). Approving moves the report to Approved for return and rejects the other waiting claims; rejecting the last waiting claim opens the report again. **Not built:** notifications (so nobody is told when a claim is made or decided; the claimant sees the answer in My claims), requests for more information, and the handover record (Stage 13). **Stage 9 (built and tested in the container; not yet tried with real Cloudinary or on a phone)**: take or choose up to 3 photos for a report, see them on the report and, as a small copy, on the list cards and in search. **Stage 8 (built, not yet seen on a phone)**: the app uses the real server: real sign-up and login (the login is kept in the phone's secure storage and restored when the app opens; an expired login signs you out), real reports with search, edit and close saved in the database, Edit profile, Change password, and a Connection card with a **Check connection** button. **Stage 7b (not yet seen on a phone; since Stage 8 it uses the real server)**: search with filters and sorting, a report's full details (private ones only on your own report), the lost and found report forms with the zone-then-detail place picker, editing and closing your own report (with a confirmation), and My reports. **Stage 7a (preview data, seen on the owner's phone)**: a mobile app skeleton in `mobile-app/` (Expo SDK 58) with the FINDIT look, Welcome, Login, Register, a Home screen with sample reports, and a Profile tab with Log out. (In 7a it showed sample data; since Stage 8 it uses the real server.) **Stage 6**: browse everyone's active reports and search them by keyword (partial words work, several words must all match, the place name is searched too); filter by type, category, colour, place, status and date range; sort four ways and page through; closed reports and private details are never in the list or the search. **Stage 5**: report a lost or found item, with the campus place chosen as a zone and a detail (which hall, which library, which class); see your own reports; open one report; edit and close your own report; the private details of a report are visible only to its reporter and to administrators (the reporter's contact details only to administrators); closed reports vanish for everyone else. **Stage 4**: sign-up, login, "who am I", profile update and password change; roles (a regular user can never become an admin by signing up); a safe script to create the first administrator; login tokens that cannot be forged; account suspension and role changes that take effect immediately; password-guessing protection; strict input checking that refuses unexpected fields |
| **Everything else** | Planned only: recovery (the handover record), notifications, matching, and the later dashboard pages |

## 2. Stages

| # | Stage | Status | Notes |
|---|---|---|---|
| 1 | Project blueprint and requirements | ✅ | Documents and diagrams complete and checked |
| 2 | Repository and environment setup | ✅ | Verified in the container and on the owner's Windows laptop |
| 3 | Backend foundation and MongoDB connection | ✅ | Verified in the container (real local MongoDB) and on the owner's laptop against Atlas |
| 4 | Authentication and user management | ✅ | Verified in the container and on the owner's laptop against Atlas. An administrator suspending or reactivating another account or changing a role: backend built in Stage 12 (container-tested, see below); the dashboard screen is not built yet |
| 5 | Lost and found item reporting | ✅ | Verified in the container and on the owner's laptop against Atlas. **Deferred on purpose:** photos (Stage 9), administrator close and reopen (built in Stage 12 **without** an audit log, D-045; the container-tested backend is below); administrator editing of a report is not part of the prototype |
| 6 | Browsing and search | ✅ | Verified in the container and on the owner's laptop against Atlas. Photos on cards arrive with Stage 9 (`image` is `null` until then) |
| 7 | Mobile app foundation and screens | 🟨 | **7a done** (project, theme, navigation, Welcome, Login, Register, Home, Profile, on preview data); verified in the container, on the owner's laptop and on the owner's phone. **7b built** (search, report details, report and edit forms, My reports, on preview data); verified in the container, **phone check pending**. D-019 settled: Expo SDK 58 |
| 8 | Connect mobile app to backend | ⚠️ | Built and tested in the container (the app's real API code passed 22 live checks against a real backend). **On the owner's laptop against Atlas (2026-12-01):** all tests pass and the live check passed 22 of 22 against Atlas. **Needs the phone** ([SETUP_GUIDE.md](SETUP_GUIDE.md) Part 9). The Stage 7 preview code moved to a test fake. Photos are Stage 9, so reports still carry no pictures |
| 9 | Image upload and storage | ⚠️ | Built and tested in the container (pretend Cloudinary). **Owner-reported on the laptop and phone (2026-12-05):** `check:photos` stores a real test picture, and a photo taken in the app was uploaded (`POST /api/v1/uploads/images` 201, about 14 seconds), the report was saved (`POST /api/v1/items` 201) and opened (200). **Still to look at on the phone:** the photo showing on the report and on the card in Search, choosing from the gallery, and a second phone seeing it. Profile pictures are not part of the prototype |
| 10 | Matching system | ⬜ | |
| 11 | Claims and ownership verification | 🟨 | Small version ([DECISIONS.md](DECISIONS.md) D-051). **Backend, phone app and dashboard built and tested in the container** (see the Stage 11 sections in the verification log). Not built: notifications, "more information" requests. **Not on your laptop or phone yet** |
| 12 | Admin dashboard | ⚠️ | Small version ([DECISIONS.md](DECISIONS.md) D-047). **Backend and dashboard built and tested in the container** (the dashboard also ran in a real browser against the real backend): sign in as an administrator, overview numbers and two charts, every report with details, close (with a reason) and reopen, accounts with suspend and reactivate. No audit log (D-045). **Owner-reported (2026-12-05):** the dashboard opened on the laptop; a normal account was correctly refused ("This account is not an administrator"); after `npm run seed:admin` and restarting the backend on a stable network, the owner reported "it's working" (no further detail). **Still to look at on the laptop:** each page (Overview charts, a report's private details, close and reopen, suspend and reactivate) ([SETUP_GUIDE.md](SETUP_GUIDE.md) Part 11) |
| 13 | Recovery workflow | ⬜ | |
| 14 | Notifications | ⬜ | |
| 15 | Analytics | ⬜ | |
| 16 | Security review | ⬜ | Includes the dev-tooling audit findings in section 5 |
| 17 | Integration and end-to-end testing | ⬜ | |
| 18 | Bug fixes and UI refinement | ⬜ | |
| 19 | Documentation | ⬜ | |
| 20 | Final presentation and demonstration | ⬜ | |

## 3. Component status

| Component | Planned | Implemented | Verified |
|---|---|---|---|
| API endpoints ([API_CONTRACT.md](API_CONTRACT.md)) | 37 | **27**: the 7 claim endpoints (Stage 11, container only: `POST /claims`, `GET /claims/mine`, `GET /claims/:id`, `PATCH /claims/:id/withdraw`, `GET /admin/claims`, `GET /admin/claims/:id`, `PATCH /admin/claims/:id/review`), the 5 administrator endpoints (Stage 12, tested in the container: `GET /admin/overview`, `GET /admin/items`, `PATCH /admin/items/:id/status`, `GET /admin/users`, `PATCH /admin/users/:id`), `POST /uploads/images` (Stage 9, tested with a pretend Cloudinary), and the 14 others: `GET /health`, `GET /meta/options`, `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/password`, `POST /items`, `GET /items`, `GET /items/mine`, `GET /items/:id`, `PATCH /items/:id`, `PATCH /items/:id/close` | Container, and the owner's laptop (Atlas, through Postman). For the 6 Stage 5 endpoints the laptop result is owner-reported ("it all went well") without the individual replies. `GET /items` (Stage 6): also checked on the laptop against Atlas with 14 PowerShell checks (run by a Claude Code session in VS Code, relayed by the owner) |
| Database collections ([DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)) | 6 | **3**: `users`, `items`, `claims` (Stage 11, container only) | Container and the owner's Atlas database (the `items` collection is created by the server on its first start; not separately inspected in Atlas) |
| Mobile screens ([ARCHITECTURE.md](ARCHITECTURE.md#5-mobile-app-structure)) | 16 | **14 built, using the real server** (Welcome, Login, Register, Home, Search, Report details, Report for lost and found, Edit report, My reports, Profile, Edit profile, Change password, and for Stage 11 the claim form and My claims). **Not built:** Notifications (Stage 14) | Container (tests, bundle, dev server, and the real API code against a real backend). On the owner's phone, 7a (Welcome, Login, Home, Profile, on sample data) was reported working; **the 7b and Stage 8 screens have not been opened on a phone** |
| Dashboard pages ([ARCHITECTURE.md](ARCHITECTURE.md#6-admin-dashboard-structure)) | 10 | **5 built** (Sign in, Overview, Reports, Users, and Claims for Stage 11) | Container: tests, a production build and a real-browser run against the real backend. On the owner's laptop the dashboard opened and was reported working on 2026-12-05 (no page-by-page detail); the Claims page has not been opened there |
| Security controls ([SECURITY_PLAN.md](SECURITY_PLAN.md)) | 27 | **11 implemented** (S-01 to S-04, S-07, S-10, S-14, S-15, S-16, S-18, S-24), **11 partial** (below). S-18 is tested with a pretend Cloudinary only | Container: automated tests plus deliberately planted bugs |
| Planned backend test cases ([TEST_PLAN.md](TEST_PLAN.md)) | 103 | 64 covered by automated tests (T-ADM-01 to T-ADM-04 now run against the real admin routes; T-ADM-05 to T-ADM-07 are not in the prototype) | Container |
| Automated tests, admin dashboard (Vitest) | n/a | 53 (all run by default; no database needed) | 53 of 53 pass (container, 2026-12-05). Never run on the owner's laptop |
| Automated tests, mobile app (Jest + jest-expo) | n/a | 453 (all run by default), plus 23 live checks (`npm run test:live`) | 453 of 453 pass and 23 of 23 live checks pass (container, 2026-12-05). Owner's laptop (commit `5d39091`, 2026-12-01, before Stage 9): 387 of 387 pass, and 22 of 22 live checks pass against the real server and Atlas |
| Automated tests, backend (Jest) | n/a | 581 (341 run by default, 240 need a real database) | `test:db`: 581 of 581 pass (32 suites). Default `npm test`: 341 pass, 240 skipped (container, 2026-12-05). Owner's laptop (commit `5d39091`, 2026-12-01, before Stage 9): 269 passed, 156 skipped, 0 failed |
| Postman collection ([documentation/postman](postman)) | n/a | 35 requests, 64 checks (4 walk-through requests and 5 refusals added for browse and search) | Newman against a live server: 0 failed requests; the only 2 failed checks are the optional administrator login, which needs the owner's own admin details. The first 26 requests also ran in the owner's Postman against Atlas (owner-reported); the new 9 were not clicked through in Postman there; the same checks were run as PowerShell requests instead (see Stage 6 on the owner's laptop) |

**Implemented and tested** (S-15 and S-16 in Stage 3; the rest in Stage 4):
- **S-01 Password hashing:** `bcryptjs`, cost 12 by default (never below 10 in production). The raw database value is a 60-character bcrypt hash.
- **S-02 Password policy:** 8 to 72 bytes with a letter and a number; a longer password is refused, never silently cut short.
- **S-03 Token authentication:** HS256 pinned, issuer checked, key of at least 32 characters, placeholders and short keys refused. Forged, cut-off, "none"-algorithm, wrong-key and wrong-algorithm tokens are all refused.
- **S-04 Fresh user lookup:** the token holds only the user id. Suspending an account or changing a role works on the very next request.
- **S-07 No role at sign-up:** the role is never read from the request, and a sent `role` is refused outright.
- **S-10 Safe keyword search (Stage 6):** the typed text is escaped, so pattern characters are plain letters (tested with `.*`, `(.*)+$`, `[a-z]+` and the classic slow pattern `(a+)+$`); at most 60 characters and 5 words; only public fields are searched, never the private details or storage location; operator-style and repeated values are refused.
- **S-14 Rate limiting:** general, failed-login (per address and email) and sign-up limits, as described in D-030.
- **S-24 Generic login errors:** identical replies for an unknown email and a wrong password; an unknown email still pays for a full password check (tested by counting the checks, not by timing).
- **S-15 Security headers** and **S-16 CORS allow-list** (Stage 3).

**Partially started** (none of these is complete; S-06, S-11, S-12 and S-13 were started in Stage 5):
- **S-05 Role-based authorisation:** the `authorize` checkpoint now guards all five real `/admin/*` routes (Stage 12, container-tested: no login 401, an ordinary user or a recovery officer 403, a user cannot promote themselves, and a demoted administrator loses access on the very next request).
- **S-06 Ownership checks:** done for reports (only the reporter edits or closes; a stranger gets 403, and 404 for a closed report). Claims, notifications and recovery come later.
- **S-08 Strict input validation** and **S-09 NoSQL-injection resistance:** done for sign-up, login, profile, the report endpoints and the browse list; each later endpoint adds its own.
- **S-11 Private fields never public:** done for reports (`select: false` plus whitelist serializers; reporter contact only for administrators; reporter id never sent). **Claim evidence** is built the same way in Stage 11 (container-tested; not yet on a device).
- **S-12 Mass-assignment protection:** done for reports (`status`, `reporterId`, `reportType` on edit, `images`, `isMine`, `closedAt` are refused with 400).
- **S-13 Status state machine:** the report transition table exists and is checked for every combination; closing uses it. Claim transitions are built in Stage 11 (container-tested): a claim moves a found report to under verification, an approval to approved for return, and a rejection or withdrawal back to open, all through the same table.
- **S-17 Request size limits:** JSON bodies over 100 kB are refused. Upload and pagination limits come later.
- **S-19 Secrets management:** `.gitignore` and `.env.example`; the server refuses to start without the database setting or the token key; secrets cannot appear when the config is printed; error text is redacted; placeholders left in the secret or seed password are refused. The push-time secret scan comes later.
- **S-20 Safe error handling:** unexpected errors return a generic 500 with no detail; all known errors use the standard format.
- **S-23 Account suspension:** enforced at login and on every request. An administrator can now suspend and reactivate another account through the API (Stage 12, container-tested: the suspended person's old token is refused on the very next request); the dashboard button is not built yet.

## 4. Verification log

### Stage 1 (documents)
Mermaid diagrams (5 of 5 render, `@mermaid-js/mermaid-cli` 11), internal links and anchors, JSON examples, endpoint index vs. detail sections (37 = 37), decision references, secret/placeholder scan, and WCAG contrast calculations. All passed. Contrast findings changed the design (see [ARCHITECTURE.md](ARCHITECTURE.md#12-design-tokens)).

### Stage 2 (backend foundation), 2026-11-22
Environment: Linux container, Node 22.23.5, npm 10.9.9, Git 2.43.0.
Installed: express 5.3.0, dotenv 18.0.10 · dev: jest 30.5.2, supertest 7.3.2.

| Check | Method | Result |
|---|---|---|
| Automated tests | `npm test` | ✅ 20 of 20 pass (2 suites) |
| Tests can actually fail | Deliberately made the 500 handler leak the error message, then deliberately stopped hiding the framework header, then restored both | ✅ 2 tests failed, then 1 failed. Files restored byte-for-byte |
| Real server answers | Started with `npm start`, called with `curl` | ✅ health 200 in the standard format; unknown URL 404 in the standard format; malformed JSON 400 in the standard format; no `X-Powered-By` header |
| Reachable from the network | `curl` to the machine's network address, not `localhost` | ✅ HTTP 200. The server accepts connections from other devices, which a phone will need |
| Clean shutdown | SIGTERM, and SIGINT (Ctrl+C) sent to the server process | ✅ Logs "Shutting down", exit code 0. Stopped in 5 ms with a browser-style keep-alive connection open |
| Bad settings | `PORT=abc`, `NODE_ENV=staging` | ✅ Plain-words message, exit code 1 |
| Port already in use | Started a second server on the same port | ✅ Plain-words message, exit code 1 |
| Auto-restart | `npm run dev`, then changed a file | ✅ Restarted and kept answering |
| `.gitignore` protects secrets | Created fake `.env`, `.env.local`, `.pem`, `.zip` and a nested `node_modules`; asked Git | ✅ All ignored. `.env.example` explicitly allowed |
| **Fresh download from GitHub** | Cloned the pushed branch into an empty folder, then ran `npm install`, `npm test`, `npm start` and called the server, with no files carried over from the working copy | ✅ Installed 364 packages; 20 of 20 tests pass; health returned 200 and an unknown URL returned the standard 404; all documentation checks pass on the downloaded copy. Both commits show the owner as author |
| Dependency audit | `npm audit` | ⚠️ **Production dependencies: 0 vulnerabilities. Dev tooling: 18 moderate**, all in Jest's own test tooling (`minimatch`/`glob`), which never ships. npm's suggested fix downgrades Jest to an older version, so it was **not** applied. Revisit at Stage 16 |

### Stage 2 on the owner's laptop, 2026-11-22
Environment (reported by the owner): Windows, PowerShell, Node v24.20.0.

| Check | Result |
|---|---|
| Download from GitHub (`git clone`) | ✅ On the right branch and up to date. `git log` showed the expected three commits (`c89e019`, `94fd3b7`, `68b46da`) |
| `npm install` | ✅ Added 362 packages (audited 363). Same harmless `glob` deprecation notice and same 18 dev-only moderate advisories as in the container. The count differs from the container's 364 by 2, most likely platform-specific optional packages |
| `npm run dev` | ✅ Output matched [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 2 exactly |
| Browser: `/api/v1/health` | ✅ `{"success":true,"data":{"status":"ok",...}}` |
| Browser: `/api/v1/nope` | ✅ `{"success":false,"error":{"code":"NOT_FOUND",...}}` |
| `npm test` | ✅ 2 suites, **20 of 20 tests pass** (7.5 s) |

Not reported by the owner: Ctrl+C shutdown on Windows, and whether a firewall prompt appeared.

**Not verified in Stage 2**
- macOS, or Windows with a Node version other than 24.20.0. (Node 23 is not supported by Jest 30.)
- Access from a phone over Wi-Fi. *(Stage 8. Only "accepts network connections" was checked.)*
- Anything involving MongoDB, Cloudinary or Expo (not used yet).
- Free-tier limits of external services (accounts not created yet).

### Stage 3 (database, security headers, CORS), 2026-11-22
Environment: Linux container (Ubuntu 24.04, Node 22.23.5) using the new `findit` environment (allows `fastdl.mongodb.org`, D-024). Installed: mongoose 9.12.3 (driver 7.8.0), helmet 8.3.0, cors 2.8.6 · dev: mongodb-memory-server-core 11.4.0. Test database: a real, throwaway MongoDB 8.0.17.

| Check | Method | Result |
|---|---|---|
| Plain `npm test` (as on the owner's laptop) | `npm test` | ✅ 64 pass, **7 skipped** (database tests), 0 fail. Skipping is announced |
| All tests with a real database | `npm run test:db` | ✅ **71 of 71 pass** |
| Tests can actually fail | Deliberately broke the code three ways: health always says "connected"; CORS lets every website in; the password is visible when the config is printed | ✅ 4, 3 and 1 tests failed. Files restored byte for byte |
| Real server + real MongoDB (with login) | Started the real server, asked for health, pressed Ctrl+C | ✅ `database: "connected"`; clean exit code 0 |
| `check:db` | Against a working database, using an environment variable and again using a real `.env` file | ✅ Both succeeded. `.env` confirmed ignored by Git |
| Failure explanations | Missing setting; placeholder left in; wrong password (a real database authentication failure); nothing listening | ✅ Each gave a plain-English reason and exit code 1 |
| No secrets in output | Searched all server and `check:db` output from a real wrong-password failure for the passwords | ✅ 0 occurrences |
| **Fresh download from GitHub** | Cloned the pushed branch into an empty folder (commit `999cb9c`, 52 files, author is the owner), then `npm ci`, `npm test`, `npm run test:db`, `check:db`, real server, CORS headers and the documentation checks, all from that copy | ✅ Installed 413 packages; default run 64 passed, 7 skipped; `test:db` 71 of 71 pass; `check:db` succeeded; health `database: connected`; the allowed website got its CORS header and another got none; documentation checks pass |

**Bugs found by this verification and fixed**
1. **MongoDB driver under Jest:** every database test failed with *"Missing required sub-document 'driver'"*. Root cause (confirmed in the driver's source): it loads `os` via a dynamic `import()` that Jest cannot run, so its handshake is empty. Plain Node connects fine (checked with 8.0.17 and 8.2.6). Fixed in the test helper only (D-026).
2. **Misleading shutdown message:** Ctrl+C printed "Database connection lost. Trying to reconnect...". Fixed.
3. **`[object Object]`** at the end of the unreachable-database explanation. Fixed, with tests.

### Stage 3 on the owner's laptop and MongoDB Atlas, 2026-11-23
Environment (reported by the owner): Windows, PowerShell, Node v24.20.0; MongoDB Atlas free (M0) cluster, region Paris, MongoDB server **8.0.39**.

| Check | Result |
|---|---|
| `git pull`, then `npm ci` | ✅ After restoring a `package-lock.json` that `npm install` had rewritten (see below). `npm ci` added 411 packages (the container's 413; the 2-package difference is platform-specific optional packages) |
| `npm test` | ✅ 4 suites passed, 2 skipped; **64 passed, 7 skipped, 0 failed** (9 s) |
| `npm run check:db` against Atlas | ✅ **SUCCESS**: database `findit`, server 8.0.39, address `ac-...-shard-00-00...mongodb.net`. Confirms Mongoose 9 / driver 7.8 against a real Atlas cluster, and the credentials, the IP allow-list and the connection-string format (the three-server `mongodb://` form that Atlas offered) |
| `npm run dev` + health page | ✅ `{"success":true,"data":{"status":"ok","database":"connected",...}}` |
| Atlas security setup | ✅ Owner reports: leaked Atlas Admin user deleted; the app uses a limited `findit_app` user |
| Update to the final Stage 3 commit (`620f778`) | ✅ `git pull` fast-forwarded with no conflict (the `package-lock.json` problem did not recur); `npm ci` added 411 packages; `npm test`: 4 suites passed, 2 skipped, **66 passed, 7 skipped, 0 failed** (12 s) |

**Problems met during the owner's setup, and what changed**
1. **`git pull` blocked by `package-lock.json`:** `npm install` on the laptop rewrote it (cause not reproduced in the container; most likely a newer npm). Fix: `git restore package-lock.json`. Prevention: the guides now use `npm ci`, which never rewrites the lock file.
2. **A database password was pasted into the chat.** It was rotated (new user, old user deleted). The setup guide and security plan now say what to do and to mask secrets when asking for help. The Atlas quick setup also creates an **Atlas Admin** user, so the guide now has the owner create a limited user and delete the admin one.
3. **`MONGODB_URI=MONGODB_URI=...`** (label pasted twice) gave a generic error. The program now recognises this slip and says exactly what to delete (new tests added).

**Not verified in Stage 3**
- `npm run test:db` on Windows (optional; about 760 MB one-time download).
- That the `findit_app` user's role is exactly "Read and write to any database" (owner-reported, not independently checked).
- Atlas free-tier limits (about 512 MB storage) were not measured.

### Stage 4 (accounts, login, roles, rate limiting), 2026-11-23
Environment: Linux container (Node 22.23.5) with a real, throwaway MongoDB 8.0.17. Installed: bcryptjs 3.0.3, jsonwebtoken 9.0.3, zod 4.6.7, express-rate-limit 8.7.5.

| Check | Method | Result |
|---|---|---|
| All tests with a real database | `npm run test:db` | ✅ **200 of 200 pass** |
| Plain `npm test` (as on the owner's laptop) | `npm test` | ✅ 140 pass, 60 skipped, 0 fail |
| Tests can actually fail | 25 realistic security bugs planted one at a time (every sign-up becomes admin, strict validation loosened, suspended check removed, token algorithm not pinned, unknown email answered differently or without a password check, password hash in the response, unique email removed, login not rate limited, role check removed, passwords stored in plain text, current password not checked, profile accepts a role, validation skipped, suspension revealed to guessers, password hash always loaded, rate limit ignored, role trusted from the token, correct logins counted against the limit, login budget ignoring the email, sign-up not limited, placeholder secret accepted, placeholder admin password accepted, ...) | ✅ **All 25 caught.** One initially slipped through (the link from the settings to the limiter), so a test was added. The source was confirmed byte for byte identical after every batch |
| Live end-to-end | Real server and real MongoDB, driven with `curl`: seed the admin through a real `.env` file, sign up, log in, who-am-I, profile change, password change, a hand-written "none" token, 11 wrong-password guesses | ✅ All as designed. The lock-out came after exactly 10 failures, refused even the correct password, and did not affect another account. At the default strength, sign-up took 0.35 s and login 0.30 s (the owner's laptop is likely 2 to 3 times slower) |
| Postman collection | Newman against a live server, with a seeded admin | ✅ 11 requests, 19 checks, **0 failed** |
| What is really stored | Read the raw database documents | ✅ `$2b$12$` hashes of 60 characters; the roles are right; no plain passwords |
| No secrets in logs | Searched the server log for every password and the signing key | ✅ 0 occurrences |
| Simultaneous duplicate sign-ups | Five identical sign-ups at the same instant | ✅ Exactly one account |
| Dependency audit | `npm audit --omit=dev` | ✅ **0 vulnerabilities in the 106 production packages** (including the four new libraries) |
| **Fresh download from GitHub** | Cloned the pushed branch (commit `2583763`, 66 files, author is the owner) into an empty folder, then `npm ci` (431 packages), `npm test`, `npm run test:db`, the documentation checks and a JSON check of the Postman collection | ✅ Default: 140 passed, 60 skipped. `test:db`: **200 of 200 pass**. Documentation checks pass. Collection is valid |

**Problems found by this verification and fixed**
1. **Rate-limit design flaw:** the first design counted every sign-up and login request (10 per address per 15 minutes). It would have locked out the owner after about ten Postman clicks, and a whole campus behind one shared address after ten logins. Redesigned to count only **failed** logins per address and email (D-030).
2. **Zod 4 checks the format before trimming:** an email with stray spaces would have been wrongly refused, and a 300-character email passed. Fixed (D-031).
3. **Misleading message:** a profile update containing the forbidden field `email` also said "Send at least one field to change". Fixed.
4. **Placeholder text accepted as a secret:** a forgotten `<paste the key here>` would have become the token-signing key, and a forgotten placeholder could have become the admin password. Both are now refused.
5. **Test gap:** the deliberate-bug check revealed that nothing proved the rate limits in `.env` were used. A test was added.

### Stage 4 on the owner's laptop and MongoDB Atlas, 2026-11-23 and 2026-11-24
Environment (reported by the owner): Windows, PowerShell, Node 24.20.0, MongoDB Atlas free cluster.

| Check | Result |
|---|---|
| `git pull`, then `npm ci` | ✅ Fast-forward with no conflict (the lock-file problem did not recur). 429 packages (431 in the container; platform difference) |
| `npm test` | ✅ **140 passed, 60 skipped, 0 failed** (7 suites passed, 7 skipped) |
| `npm run seed:admin` against Atlas | ✅ **SUCCESS**: the first administrator now exists in the real Atlas database |
| Postman collection imported | ✅ Import Complete; all 11 requests are present (owner's screenshot) |
| Starting the server and running the Postman requests | ✅ After switching from the MTN MiFi to the phone's hotspot (mobile data), `npm run check:db` connected to Atlas (server 8.0.39). Then, owner-reported: health 200 with `database: connected`; Register (one `ECONNRESET` on the first try, a retry gave 201); Login, Who am I, Update profile and Change password all as expected; the four refusals (sign-up as admin, change email via profile, wrong password, no token) were all refused as designed; the administrator login gave 200 |

**Added on 2026-11-24 in response to the network problem:** a `MONGODB_TIMEOUT_MS` setting (default 10 seconds, 1 to 120 seconds allowed) so a slow mobile connection can be given longer to reach Atlas, and a hint in the timeout message pointing to it. Verified in the container: 208 of 208 tests pass, and the setting measurably changes how long `check:db` waits (1.5 s setting gave up after 1.7 s; 4 s after 4.2 s). Not yet tried on the owner's network.

**Also added on 2026-11-24, after the owner's first Postman request failed once with `ECONNRESET` (a retry worked):** the server now keeps idle connections open for 65 seconds instead of Node's default 5 (`utils/configureServer.js`), because clients that reuse a connection just as the server closes it get that error. Verified in the container: 210 of 210 tests pass, removing the setting makes 2 tests fail, and the real server advertises `Keep-Alive: timeout=65` and still shuts down in 10 ms with an idle connection open. The glitch itself is timing-dependent, so it could not be reproduced here; the owner's retry succeeding fits this cause but did not prove it.

**Not verified in Stage 4**
- **Password-hashing time on the owner's laptop** (estimated at 0.7 to 1 s per login at cost 12). Not measured.
- **The `findit_app` and Atlas allow-list settings** are owner-reported, not independently checked.
- **Why the server window sometimes returned to the prompt on its own.** The owner reported that `npm run dev` stopped by itself (twice, with no error message and no "Shutting down" line). The exit code was not captured, and the server stayed up long enough for every check. Suspected causes: an accidental Ctrl+C or window action, or watch mode. Watch item, see section 5.

### Stage 5 (lost and found reporting), 2026-11-24
Environment: Linux container (Node 22.23.5) with a real, throwaway MongoDB 8.0.17. **No new dependencies were added** (the lock file did not change).

| Check | Method | Result |
|---|---|---|
| All tests with a real database | `npm run test:db` | ✅ **350 of 350 pass** (20 suites) |
| Plain `npm test` (as on the owner's laptop) | `npm test` | ✅ 237 pass, 113 skipped, 0 fail |
| Tests can actually fail | **34 realistic bugs planted one at a time**: a closed report visible to strangers; strangers or administrators given the wrong view; the reporter's contact details shown to the reporter; everyone counted as the owner; 404 turned into 403; an administrator allowed to edit or close; "my reports" listing everyone's, oldest first, skipping the wrong page, rounding the page count down, ignoring each filter; editing allowed in any status; edit or close without an owner check; closing without the status rules; found-only fields accepted on a lost report; an old hall name carried into a new zone; `null` no longer clearing a field; the close time forgotten; private fields always sent or the storage location leaked on a lost report; `/items/mine` swallowed by `/items/:id`; creating without a login; unknown fields accepted on create and on edit; future dates allowed up to a month ahead; dates allowed ten years back; `select: false` removed from each of the three private fields; `reportType` or `reporterId` made changeable | ✅ **All 34 caught.** One slipped through the first time (nothing checked that the close reason is hidden by default), so a test was added and that bug was then caught. After the batches the source was confirmed identical: the full suite passed again |
| Live end-to-end | Real server (`node src/server.js`) and a real throwaway MongoDB; the whole Postman collection run by Newman, then raw `curl` with a stranger, the reporter and a seeded administrator | ✅ 26 requests, 0 failed; 47 checks, with only the 2 optional administrator-login checks failing (no admin details were set in this run). A stranger saw no private details and no reporter; the administrator saw both; a stranger's edit, a stranger's close and an administrator's edit were all `403` |
| Place options | `GET /meta/options` as served | ✅ 16 zones when first built (15 after the follow-up below); male halls are a pick-list including Winslow; the library asks for a description |

**Design decisions made in this stage** (see [DECISIONS.md](DECISIONS.md) D-033 to D-036): the location is a zone plus a detail; the date rules; administrator edit and close wait for the audit log; closed reports are invisible except to the owner and administrators.

### Stage 5 on the owner's laptop and MongoDB Atlas, 2026-11-24
Environment (reported by the owner): Windows, PowerShell, Node 24.20.0, MongoDB Atlas free cluster (server 8.0.39).

| Check | Result |
|---|---|
| `git pull`, then `npm ci` | ✅ Fast-forward `373389b..92a4732` with no conflict; 429 packages |
| `npm test` | ✅ **237 passed, 113 skipped, 0 failed** (12 suites passed, 8 skipped), pasted by the owner |
| Starting the server | ⚠️ The first two `npm start` attempts and the first `check:db` could not reach Atlas ("The database did not answer in time"). This was the connection (network or Atlas allow-list), not the code: the failure happens before any report code runs. After the owner changed the connection, `npm run check:db` printed SUCCESS (server 8.0.39). The owner did not say which change fixed it |
| Postman: requests 6 to 12 and the 12 refusals | ✅ **Owner-reported:** "it all went well", with 400, 401, 404 and 409 replies seen in the refusal folder. The individual replies were not sent, so each request's result is not independently confirmed |
| Optional administrator login | Not reported for this stage (it passed in Stage 4) |

**Follow-up on 2026-11-24 after the owner's answers:** the owner confirmed that **Emerald Hall and Topaz Hall are male halls** and that **"Nyberg" is the right spelling**. Both halls were added to the male-hall list, and the temporary "Other halls" zone was removed, so there are now **15 zones** (D-033). Container: 350 of 350 tests pass again.

**Not verified in Stage 5**
- **The `items` collection and its five indexes in Atlas** were not looked at directly; the Postman requests working implies they exist.
- **The place names.** They come from the owner's list of Babcock University places. The owner confirmed Emerald, Topaz and Nyberg only; the rest were not independently checked.
- **No performance test** of listing with many reports; the indexes exist, the volume is campus scale.
- **Photos, browsing everyone's reports, administrator edit and close** do not exist yet (Stages 9, 6 and 12).

### Stage 6 (browse and search), 2026-11-24
Environment: Linux container (Node 22.23.5) with a real, throwaway MongoDB 8.0.17. **No new dependencies were added** (the lock file did not change).

| Check | Method | Result |
|---|---|---|
| All tests with a real database | `npm run test:db` | ✅ **425 of 425 pass** (22 suites) |
| Plain `npm test` (as on the owner's laptop) | `npm test` | ✅ 269 pass, 156 skipped, 0 fail |
| Tests can actually fail | **30 realistic bugs planted one at a time**: search text not escaped (everywhere, and just the parentheses); the private details, and separately the private storage location, made searchable; any word matching instead of all words; CLOSED, and separately RETURNED, added to the default list; the closed-status safety belt removed; the status parameter ignored; the validator allowing `status=CLOSED`; the page-size cap raised to 5000; unknown parameters accepted; one-letter search allowed; the 60-character search limit raised to 600; either end of the date range no longer inclusive; a backwards date range allowed; "newest event" sorted the wrong way; no tie-breaker in the sort; paging skipping the wrong number; the page count rounding down; the list needing no login; the zone name no longer searched; only one search word kept; words not lower-cased; search made case-sensitive; each of the type, category, colour and place filters ignored or pointed at the wrong field | ✅ **All 30 caught on the first run.** Afterwards `src/` and `tests/` were compared with a backup taken before the run and were identical |
| Live end-to-end | Real server (`node src/server.js`) and a real throwaway MongoDB; the whole Postman collection run by Newman, then raw requests | ✅ **35 requests, 0 failed; 64 checks, with only the 2 optional administrator-login checks failing** (no admin details were set in this run). A search for another person's private text and for a storage place found nothing; a search for part of a word found the report as a public card with no private field, no name and no email; `category[$ne]=KEYS` and `status=CLOSED` were `400`; no login was `401`. The server log held no errors |

**Design decisions made in this stage:** see [DECISIONS.md](DECISIONS.md) D-037 (words must all match; escaped, public fields only; `CLOSED` refused; stable paging).

**Found and fixed while building:** a badly formatted date filter (for example `14/11/2026`) produced two messages for the same field. It now says once that the format is wrong.

**On the owner's laptop and MongoDB Atlas, 2026-11-25**
Environment (reported by the owner): Windows, PowerShell, Node 24.20.0, npm 11.6.2, MongoDB Atlas free cluster, commit `89fc348`, working tree clean. These checks were run by the **Claude Code extension in VS Code on the laptop** (a separate session from the cloud one) and the results were pasted by the owner. I did not watch them run.

| Check | Result |
|---|---|
| `git pull` | ✅ Fast-forward to `89fc348`. Windows Git printed `Unlink of file '.git/objects/pack/...idx' failed` after the fetch. It is harmless housekeeping (another program had the old file open); answering `n` is safe |
| `npm ci` | ✅ 429 packages |
| `npm test` | ✅ **269 passed, 156 skipped, 0 failed** |
| `npm start` | ✅ `Connected to MongoDB (database "findit")` and `FINDIT API is running`; health check `200` with `database: connected`. (The first start the day before could not reach Atlas: a network problem, not the code) |
| The Part 7 checks, as PowerShell requests against the running server | ✅ **14 of 14 passed:** 5 setup steps (register `201`, login `200`, report a lost item `201`, report a found item `201`, close the lost item `200`); browse `200`, search by part of a word `200`, filter and sort `200`, search with pattern characters `200`; and the 5 refusals, each `400` (one-letter search, `status=CLOSED`, `limit=500`, `category[$ne]=KEYS`, backwards date range). The session also confirmed that the found keys were listed, the closed report was not, no private field appeared on a card, and the fake account's name and email were not on any card |
| Data added to Atlas | 1 fake account (`@example.com`) and 2 fake reports (the lost one is closed). No password, token or email was printed |

**Not verified in Stage 6**
- **The Postman collection import on the laptop** for the 9 new requests (the PowerShell requests copied their bodies and pass rules).
- **Search speed with many reports.** A partial-word search scans, it cannot use an index. Only a small number of reports was tried. At campus scale this should be fast, but it was not measured with realistic volumes ([SECURITY_PLAN.md](SECURITY_PLAN.md) risk 16).
- **Photos on cards** do not exist yet (`image` is `null`, Stage 9).

### Stage 7, checkpoint 7a (mobile app foundation), 2026-11-25
Environment: Linux container (Node 22.23.5). Expo SDK 58, React Native 0.88.1, React 19.3.0, React Navigation 7. **Never run on a phone.**

| Check | Method | Result |
|---|---|---|
| All mobile tests | `npm test` in `mobile-app` | ✅ **111 of 111 pass** (10 suites), no warnings |
| Tests can actually fail | **31 realistic bugs planted one at a time** (weaker password rules; bytes counted as characters; a date shown a day early; a "future" date reading "-1 days ago"; missing and wrong labels; the raw place code shown; a slow old answer overwriting a new one; the Lost filter asking for the wrong kind; a dead Try-again button; the wrong form opened; sign-out keeping the user; a refused login still signing in; a stuck loading state; a disabled button still firing; a role sent at sign-up; the password trimmed; the form not checked; the server's message hidden; private details on a card; "Your report" missing; a visible password; an error not announced; unreadable badge text; a pale brand colour; a faint form outline) | ✅ **All 31 caught.** Afterwards the source was identical to a backup taken before the run |
| The app builds for Android | `expo export --platform android` | ✅ 2.4 MB Hermes bundle; every import resolves |
| The real development server | `expo start --offline`; asked for the manifest and bundle the way Expo Go does | ✅ Manifest: app `FINDIT`, `runtimeVersion exposdk:58.0.0`. Bundle request: `200`, 5.5 MB, no errors in the Metro log |
| The app agrees with the backend | Tests read the backend's own code | ✅ The app is never stricter than the server on names, emails or passwords, and agrees on every password case tried; every category, colour, status and report type the backend can send has a label; every category has a real icon; the preview report cards have exactly the fields the backend's `toItemCard` produces; the preview place names match the backend's. (These are skipped, with a warning, if the backend's libraries are not installed.) |

**Found and fixed while building**
1. `expo-asset` was missing. The icon fonts need it, so the app could have failed on the phone. A test caught it.
2. A disabled button still reacted in a test. It now uses React Native's own `disabled` setting as well.
3. An error message box was not read out as one unit by screen readers. Fixed.
4. The container cannot reach the Expo servers that `expo install` uses, so versions were taken from the SDK's own list inside the `expo` package ([DECISIONS.md](DECISIONS.md) D-039).

### Stage 7, checkpoint 7a on the owner's laptop and Android phone, 2026-11-25
Environment (reported by the owner): Windows, PowerShell, Node 24.20.0, Android phone with Expo Go. The laptop steps were run by a Claude Code session in VS Code and relayed by the owner; the phone steps were done by the owner.

| Check | Result |
|---|---|
| `git pull` | ✅ Fast-forward to `1d2200a`, clean working tree |
| `npm ci` in `mobile-app` | ✅ 1,086 packages in about 6 minutes; only deprecation warnings; npm's summary: 23 vulnerabilities (22 moderate, 1 critical), the findings already recorded in section 5 |
| `npm test` (first run) | ⚠️ **108 passed, 3 failed**: three tests that draw a whole screen hit Jest's 5-second limit ("Exceeded timeout of 5000 ms"); the run took 103 s. This was a slow first run on an empty cache, not a wrong result |
| `npm test` (second run, nothing changed) | ✅ **111 of 111 pass** in 20.8 s. Nothing else changed between the runs, which fits the cold-cache explanation without strictly proving it |
| Fix | The test time limit was raised to 30 seconds (`testTimeout` in `mobile-app/package.json`), so a first run on a slow laptop no longer fails. Container: 111 of 111 still pass |
| `npx expo start`, then scanning the QR code with Expo Go | ✅ **Owner-reported: "all is working".** The app opened in Expo Go and the owner logged in and logged out. This also confirms that Expo SDK 58 (D-019) is what the owner's Expo Go supports |

**Not verified in 7a**
- **Which network worked** (same Wi-Fi, hotspot or tunnel) was not reported, and neither was anything that looked wrong. Only "all is working" was reported, so the finer points (the look on the phone's notch and bars, keyboard behaviour, text cut off, how comfortable the buttons are) are **not individually confirmed**.
- **The Register screen, the Home filters and pull-to-refresh, and the five tabs** were not individually reported on the phone (they pass their automated tests).
- **The three placeholder tabs** have no function yet. Photos on cards arrive in Stage 9.

### Stage 7, checkpoint 7b (search, details, report forms, my reports), 2026-11-25
Environment: Linux container (Node 22.23.5). Expo SDK 58. **The 7b screens have never been opened on a phone.**

| Check | Method | Result |
|---|---|---|
| All mobile tests | `npm test` in `mobile-app` | ✅ **293 of 293 pass** (16 suites), no warnings |
| Tests can actually fail | **48 realistic bugs planted one at a time** across the form rules (a far-future or ancient date allowed, a hall not taken from the list, the library detail no longer required, limits raised, found-only fields sent on a lost report, text not trimmed, nothing-changed not noticed, a wrong date or month), the search (any word instead of all, private details searched, closed or returned reports in the list, a wrong sort, wrong paging, other people's reports in My reports), the store rules (strangers seeing private fields or closed reports, anyone editing, editing or closing in any status, an old place detail kept in a new zone) and the screens (form not checked, form not cleared, the wrong report opened, closing without asking, edit and close offered in any state, a one-letter search, a filter ignored, "Load more" replacing instead of adding, a slow old search overwriting a new one, a list that stays open, the wrong "Yesterday", Home cards not tappable) | ✅ **All 48 caught.** On the first run **44** were caught; **4 slipped through** because the sample reports contained no returned report, no closed report of someone else's, no other-person report with private data, and no description with spaces around it. Four tests were added and those four bugs were then caught. Afterwards the source was identical to a backup |
| The app builds for Android | `expo export --platform android` | ✅ 2.5 MB bundle; every import resolves |
| The real development server | `expo start --offline`; manifest and bundle requested the way Expo Go does | ✅ Manifest: app `FINDIT`, `runtimeVersion exposdk:58.0.0`. Bundle: `200`, 5.6 MB, no errors |
| The form agrees with the server | The form's yes or no is compared with the backend's own `createItemSchema` on 26 cases, and with the backend's own place rules for **every hall, church and auditorium name** | ✅ Same answer every time |
| The preview data agrees with the server | Tests read the backend's own code | ✅ The preview place list is **exactly** the backend's (every zone, hall and church); the preview report details have exactly the fields the server's `toItemDetail` sends, for a stranger and for the owner, lost and found, before and after editing and closing |
| Icons | A test scans the app for every icon name it uses | ✅ All 20 are real icons (a typo would show as an empty square) |

**Found and fixed while building**
1. The "Private" box on the form had a light purple background, so its grey helper text would have been below the readable contrast your design document warns about (4.42:1). It is now a white box with a purple outline.
2. After closing a report, "Closed" appeared twice on the screen (the status badge and a label). The label now reads "Closed on".
3. A long list drew only its first 10 names until scrolled. The place lists are short (at most about 30 names), so they are now drawn in full.

**Not verified in 7b**
- **Opening any 7b screen on the phone:** the look, the keyboard, scrolling in the long lists, the pick-list windows (full-screen lists), how the date buttons feel, and whether text is cut off.
- **Saving to the real server.** Everything here is preview data: a report you make is kept on the phone only until the app closes, and nothing is sent anywhere (Stage 8).
- **The mobile tests on the owner's laptop** for 7b.
- **Photos** (Stage 9), **claims** (Stage 11) and **notifications** (Stage 14) have no screens yet.

### Stage 8 (the app talks to the real server), 2026-11-30
Environment: Linux container (Node 22.23.5), a throwaway MongoDB 8.0.17 and the real backend (`node src/server.js`). **Never run on the owner's laptop against Atlas, and never on a phone.**

| Check | Method | Result |
|---|---|---|
| All mobile tests | `npm test` in `mobile-app` | ✅ **387 of 387 pass** (23 suites), no warnings. The 293 tests from 7b still pass unchanged in meaning: only 3 needed updating (two asserted the old "Preview" notice; one expected the old preview's answer for a closed-status request, where the real server says 400) |
| The app's real API code against the REAL backend | `npm run test:live`: the app's own client, API files and form rules against the real Express server and a real MongoDB | ✅ **22 of 22 pass, and again on a second run against the same database.** It covers: server health; the full place list; sign-up (a regular user, token saved, no password hash); a duplicate email; a wrong password and an unknown email giving the same message; login; restoring a saved login; a garbage login being forgotten and the app being told; the server's refusals naming fields; a lost report from the form to the server and back (accepted by the real validator); My reports; search by partial words, place and several words; **private details never searchable**; another person seeing no private fields; another person getting 403 on edit and close; editing with exactly the changes the form works out (including clearing a box and moving zone); found-only fields refused on a lost report; closing hiding the report from others (404) while the owner keeps it (and 409 on a late edit or a second close); a found report's private storage place; paging and the size limit; profile changes and removing a phone number; a wrong current password naming the field; a password change working for the next login; an unreachable server; and **a check that the pretend server used by every other test replies with the same fields as the real server** |
| Tests can actually fail | **44 realistic bugs planted one at a time** in the token handling (sent to public requests, put in the web address, the wrong scheme), error handling (a timeout reported as no connection, any JSON counted as success, the server's field errors dropped, a wrong password signing the person out, a wrong waiting time, filters sent empty, text not encoded), the server address (setting ignored, wrong port, Expo's own port copied, tunnel not noticed), secure storage (a bad name, errors crashing, clearing not deleting), the login (token not saved or not used, sign-up sending a role, an expired login kept, a lost connection forgetting the saved login, logout leaving it), the login state (an expired login not signing out, profile changes not shown), the profile rules (phone pattern, emptied phone, same new password, mismatched confirmation) and the screens (every box sent, details not shown, password form unchecked, the connection check always saying "Connected", a wrong address shown) | ✅ **All 44 caught.** At the first attempt **42** were caught; **2 slipped through** (a login sending an old token, because my test had cleared it first; and the retry for the form lists, which no test pressed). Two tests were added and those bugs were then caught. Afterwards the source was identical to a backup |
| The app builds for Android and the dev server serves it | `expo export`; `expo start --offline` | ✅ 2.5 MB bundle; manifest `FINDIT`, `runtimeVersion exposdk:58.0.0`; bundle `200` (5.6 MB), no errors |
| Backend | `npm run test:db` | ✅ 425 of 425 still pass (the backend did not change) |
| **Fresh download from GitHub** | Cloned the pushed branch (commit `be6b163`, 208 files, author is the owner) into an empty folder; `npm ci` in `backend` (431 packages) and `mobile-app` (1,090 packages); `npm test`; `npm run test:live` against the real backend; the Android bundle; the documentation checks | ✅ **387 of 387** pass; the live check passes **22 of 22** (see the note below about the sign-up limit); the bundle builds; the documentation checks pass. Nothing was left uncommitted |

**The sign-up limit, found by accident:** the real server allows 20 sign-ups per hour per address, and each `test:live` run uses 3 of them. After many repeated runs the server answered `429`, so one live check failed. That was the limit working, not a bug. It also gave a real check of the app's "wait" message: the real `Retry-After` header became *"Too many attempts. Please wait about 49 minutes and try again."* After restarting the server (the counters live in memory) the clone's live check passed 22 of 22. The setup guide now says so.

**Found and fixed while building:** the live test caught nothing wrong in the app, but its two failures while I wrote it were useful: my first "pretend server matches the real one" check compared a found report with a lost one (a test mistake), and a second run on the same database showed my test was not re-runnable (it now puts a unique word in every title).

**Not verified in Stage 8**
- **The owner's laptop and Atlas:** the app has never talked to the real Atlas database, and `npm run test:live` has not been run there.
- **The phone:** none of the Stage 8 changes have been seen on a phone. In particular **the phone reaching the server on port 4000** (separate from reaching Expo on port 8081), the **Check connection** button, and the saved login surviving the app being closed.
- **Secure storage on a real phone:** the tests prove the app saves, reads and clears the token through the storage and nowhere else; that Android really stores it encrypted was not checked ([SECURITY_PLAN.md](SECURITY_PLAN.md) risk 18).
- **Plain `http`:** the traffic between the phone and the laptop is not encrypted (risk 17).
- **The 15-second timeout** was tested with a pretend server and a shortened timeout, not against a really slow network. (The "wait N minutes" message *was* checked against the real server's real rate limiter; see above.)
- **Expo's tunnel mode:** the server address cannot be worked out there; the app says so, and `EXPO_PUBLIC_API_URL` is the way round it. Not tried.
- Photos on reports arrive in Stage 9.

### Stages 7b and 8 on the owner's laptop and MongoDB Atlas, 2026-12-01
Environment: Windows 10 Pro, PowerShell 5.1, **Node v26.13.1** (the laptop was on 24.20.0 until now; Node 26 is within the project's `^22 || >=24`), npm 11.6.2, MongoDB Atlas free cluster (server 8.0.39), commit `5d39091`, clean working tree. These checks were **run by the Claude Code session on the laptop itself** (not relayed), except where marked owner-reported.

| Check | Result |
|---|---|
| `git pull` | ✅ Fast-forward `7745bb3..5d39091`, no conflict |
| `npm ci` + `npm test` in `backend` | ✅ **269 passed, 156 skipped, 0 failed** (13 suites passed, 9 skipped; the skipped ones are the database tests, as designed) |
| `npm run check:db`, first try | ❌ *"The database did not answer in time"* (30 s). **Diagnosed, not guessed:** the laptop was on the MTN MiFi (`MTN-5G-393EA0`). A public port checker answered on port 27017, so the port is not blocked. A small read-only script (it printed no host name or secret) opened a plain connection to **all 3 Atlas servers successfully**, but each refused the secure handshake with `TLS alert internal error`. That is what Atlas does when the computer's public address is **not on its Network Access list**: the MiFi's public address had changed |
| Atlas Network Access | Changed by the owner in Atlas (asked to add *Allow Access from Anywhere*; the exact entry was not reported back) |
| `npm run check:db`, after that | ✅ **SUCCESS**: database `findit`, server 8.0.39 |
| `npm ci` + `npm test` in `mobile-app` | ✅ **387 of 387 pass** (23 suites, 62 s), including the backend comparison tests. No time-outs this time |
| `npm start` | ✅ `Connected to MongoDB (database "findit")`, `FINDIT API is running`. Health `200` with `database: connected`, both at `localhost` and at the laptop's Wi-Fi address `192.168.0.197` |
| The first administrator | ✅ `npm run seed:admin` cannot answer any more (it needs `SEED_ADMIN_PASSWORD`, which the owner removed as Part 4.5 says). A read-only count instead (no email printed): **1 active administrator** and 3 active regular accounts (before the live check below) |
| Network and firewall | The Wi-Fi profile is **Public**, address `192.168.0.197/24`. Windows Firewall already has an **allow** rule "Node.js JavaScript Runtime" for `C:\Program Files\nodejs\node.exe`, inbound TCP and UDP, on **Private and Public**; the Public profile blocks other incoming connections (the default). **No firewall change was needed, and none was made** |
| Expo (`npx expo start`) | ✅ Asked from the Wi-Fi address the way Expo Go does: manifest `200`, app `FINDIT`, `runtimeVersion exposdk:58.0.0`, `hostUri 192.168.0.197:8081` (so the app works out the server address `http://192.168.0.197:4000/api/v1` itself, D-042). Android bundle `200`, 5.3 MB, 1,103 modules, no errors. Expo offered an update to SDK 58.1; **not applied** (it would need its own check) |
| `npm run test:live` against the real server **and Atlas** | ✅ **22 of 22 pass** (50 s). This is the first run against Atlas. It created **3 fake `@example.com` accounts and their fake reports in the owner's Atlas database** |
| The phone | ⏳ **Pending**: the phone checklist (health page in the phone's browser, the app in Expo Go, sign-up, Check connection, report, search, edit, close, My reports, staying logged in, log out) was given to the owner on 2026-12-01 |

### Optional web preview of the mobile app, 2026-12-01
**A preview for looking at the screens in the laptop's browser while the phone is unavailable. It is not a check of the phone app** and nothing in this file counts as phone-verified because of it ([DECISIONS.md](DECISIONS.md) D-043, [SETUP_GUIDE.md](SETUP_GUIDE.md) 9.9).

| Check | Result |
|---|---|
| Added | `react-native-web` `^0.21.4` and `@expo/metro-runtime` `~58.0.17`, chosen by `npx expo install` for SDK 58 (it works on the laptop). `react-dom` 19.3.0 was already installed. **No app code changed** |
| `npm test` in `mobile-app` | ✅ **387 of 387 pass** (23 suites) |
| `npx expo export --platform android` | ✅ Still bundles: 2.5 MB, the same as before |
| `npx expo export --platform web` | ✅ Bundles: 1.4 MB, 654 modules |
| The page in a real browser | ✅ `npx expo start`, then `http://localhost:8081` opened in a headless Chromium (Playwright): the Welcome screen draws with the FINDIT look and icons, no console errors; Log in opens. On the web the app uses `http://localhost:4000/api/v1` |
| CORS | ✅ Confirmed that the server **refuses** the preview until `CORS_ORIGINS` includes `http://localhost:8081`: a browser-style preflight from `http://localhost:8081` gets no permission header (from `http://localhost:5173` it does), and a login in the preview was blocked by the browser (*blocked by CORS policy*; the app showed "Could not reach the server"). The owner changes that line in `backend/.env` themselves. **Logging in through the preview has not been tried yet** |

**Known web differences, documented and not fixed:** `Alert.alert` does nothing on the web, so **Close report** (the confirmation in `ItemDetailsScreen.js`) does nothing and **Change password** (`ChangePasswordScreen.js`) changes the password but shows no message and stays on the screen; `expo-secure-store` does not work in a browser (`tokenStore.js` already catches that), so the login is not remembered after a reload; and the backend's `CORS_ORIGINS` must include the web address.

### Stage 9 (photos), 2026-12-03
**Built and tested in the container. The real Cloudinary upload and the phone's camera have not been tried** ([DECISIONS.md](DECISIONS.md) D-046). The upload to Cloudinary is signed with plain HTTPS (no Cloudinary SDK); the tests use a pretend Cloudinary that records exactly what the server sent.

| Check | Result |
|---|---|
| `npm run test:db` in `backend` | ✅ **461 of 461 pass** (24 suites; 36 new tests: the photo service on its own, the upload route, reports with photos, and the Cloudinary settings) |
| Photo checks tested | ✅ Real JPEG, PNG and WebP accepted from their first bytes; a text file named `.jpg` refused with 415; over 5 MB refused with 413 before anything is sent on; no login 401; no file, wrong purpose, wrong field name 400; Cloudinary refusing, unreachable or sending rubbish becomes a plain 502 without its details; no Cloudinary settings gives 503; 20 uploads an hour per person (a third is refused at a limit of 2, and another person is unaffected); the signature sent to Cloudinary equals one worked out independently, and the secret is never sent |
| Reports with photos tested | ✅ Up to 3 photos saved; the list card carries a small copy of the first; other people see the photos but never the private fields; addresses from another cloud, another website, plain `http`, another folder or with a mismatched id are refused naming `images.N.url`; more than 3 refused; with no Cloudinary settings any photo is refused; the owner can replace, keep or remove all photos and a stranger gets 403 |
| Settings | ✅ `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` are optional; setting only some, a left-over `<` `>` placeholder or an unsafe cloud name is refused with a clear message; the key and secret are hidden when the config is printed |
| Planted bugs, backend | ✅ **8 of 8 caught:** accepting any photo address, skipping the first-bytes check, leaving the secret out of the signature, forgetting the login check on upload, allowing huge photos, leaking the reporter id in the photo list, skipping the photo check on create, skipping it on edit |
| `npm test` in `mobile-app` | ✅ **402 of 402 pass** (24 suites; 15 new tests: the size helper, the upload call, the photo field with a pretend camera and gallery, photos on cards and on the details screen, and the form's body builders) |
| Planted bugs, app | ✅ **7 of 7 caught:** new reports forgetting their photos, edits forgetting photo changes, a new photo replacing the others, the camera opening without permission, cards ignoring the photo, the upload forgetting its purpose, the photo limit ignored |
| `npx expo export --platform android` and `--platform web` | ✅ Both build with the new camera library |
| `npm run test:live` against the real server and a real MongoDB | ✅ **22 of 22 pass**, so the pretend server and the real server still have the same shapes. A photo upload to the real server (no Cloudinary settings) answers `503 UPLOADS_UNAVAILABLE`, and without a login `401` |
| `npm run check:photos` | ⏳ **Needs your laptop.** Written but never run against Cloudinary (it asks Cloudinary's ping address whether the three settings belong together). With no settings it says so and stops |
| A real upload to Cloudinary | ⏳ **Needs your laptop** after [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 10 |
| Camera and gallery on the phone | ⏳ **Needs your phone** |

**Known limitations, accepted:** a photo that is removed from a report stays in Cloudinary (design note in [ARCHITECTURE.md](ARCHITECTURE.md)); profile pictures are not built; the camera permission wording and the picture quality (0.6) have not been judged on a real phone.

### Stage 12, backend for the small admin dashboard, 2026-12-03
**Built and tested in the container** ([DECISIONS.md](DECISIONS.md) D-047). The dashboard screens are in the next section. The five endpoints are behind `authenticate` and `authorize('admin')` and have no audit log (D-045).

| Check | Result |
|---|---|
| `npm run test:db` in `backend` | ✅ **505 of 505 pass** (26 suites; 44 new tests: `tests/admin.test.js` against a real throwaway MongoDB and `tests/adminValidators.test.js` without a database). Default `npm test`: 301 pass, 204 skipped. The 402 mobile tests still pass (they load the backend validators) |
| Access tested | ✅ All five routes: no login 401; an ordinary user 403; a recovery officer 403; a user cannot make themselves an administrator (role unchanged in the database); an administrator who is demoted is refused on the very next request with the same token; a refused attempt changes nothing |
| Overview tested | ✅ User counts (total, active, suspended), lost and found counts (total, active), a count for every status (zeros included), and the five newest reports; the numbers follow a suspended account and a closed report |
| Report list tested | ✅ Closed reports included (and still absent from the public list); filter by type and status; word search only on public fields (a word that appears only in the private details finds nothing; `.*` is plain text); paging; the writer's id and name are shown but no email, phone number, private details or `reporterId`; unknown options and statuses refused |
| Close and reopen tested | ✅ Closing needs a note, records the time and reason and hides the report from everyone but its owner; closing twice, opening an open report and closing a returned report are `409`; reopening clears the close details; cancelling an approved return needs a note; closing a found report that is under verification works; bad ids, extra fields and statuses an administrator cannot choose by hand are refused; unknown id 404 |
| Accounts tested | ✅ List with role, status and name or email search (no password information in the reply); suspending cuts a person off on their very next request and blocks logging in, reactivating restores it; a role change takes effect at once; an administrator can suspend another administrator but not themselves; however many administrators are suspended or demoted one active administrator always remains; an empty request, an unknown field (even next to an allowed one), a role that does not exist, bad and unknown ids are refused |
| Planted bugs | ✅ **13 of 13 caught:** the role check removed from the admin router, an administrator allowed to change themselves, the list using the public filter (hiding closed reports), the reporter's email leaking in a row, the close reason not saved, the reopen keeping the old reason, a wrong suspended count, an unescaped account search, no note needed to cancel an approved return, the status rules skipped, a role change ignored, closing without a note allowed, and the account update accepting unknown fields. Two of the first 13 attempts were not caught (the email plant did not actually leak anything, and a non-strict schema was missed because an unknown field alone leaves nothing to do); the missing tests were added and both are now caught |
| The dashboard screens | ✅ Built; see the next section |

**Differences from [API_CONTRACT.md](API_CONTRACT.md) section 11, accepted for the prototype:** the overview has no recovery numbers (that stage is not built), has the claims numbers added by Stage 11 (`claims.waiting` and `claims.total`), and adds a count per status for a chart; the report list takes `q`, `reportType`, `status`, `page`, `limit` (no `reporterId`, no sort); there are no audit records. **Known limitation, accepted:** if two administrators suspend each other at exactly the same moment, no active administrator could remain; the repair is to put a different email in `SEED_ADMIN_EMAIL` in `backend/.env` and run `npm run seed:admin`, which creates a new administrator ([SETUP_GUIDE.md](SETUP_GUIDE.md) Part 4.4; it does not un-suspend an existing account).

### Stage 12, the admin dashboard screens, 2026-12-03
**Built and tested in the container; not yet opened on the owner's laptop** ([DECISIONS.md](DECISIONS.md) D-047, [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 11). `admin-dashboard/` is React + Vite with plain CSS and Chart.js, and talks to the five admin endpoints above, plus `POST /auth/login`, `GET /auth/me`, `GET /meta/options` and `GET /items/:id`.

| Check | Result |
|---|---|
| `npm test` in `admin-dashboard` (Vitest, pretend browser, pretend backend) | ✅ **41 of 41 pass** (2 files): the network layer (query building, token, error mapping, network failure, time-out, sign-out on an expired login but not on a wrong password) and the screens driven like a person would: sign-in (wrong password, ordinary user refused and nothing saved, suspended message, saved login restored or dropped, expired login signs out), the overview numbers and chart descriptions, the reports list with filters, search (pause, two letters), paging and going back to page 1, close needing a reason, cancelling, Escape, the server refusing, reopen, details with private parts, the slow-old-answer problem, the users list, own row without buttons, suspend, reactivate, filters and refusal |
| Planted bugs, dashboard | ✅ **20 of 20 caught:** sign-in or restore skipping the administrator check, sign out not clearing the token, the close reason not required or not sent, reopen sending the wrong status, an old answer replacing a newer one, buttons on the administrator's own row, suspend sending the wrong status, the token not sent, a wrong password signing out, an expired login not signing out, a one-letter search sent, the page not reset when a filter changes, details hiding the private details or the writer's contact, swapped chart numbers, no Reopen button, no retry button, empty options left in the address. One plant of the first 20 was invalid (it broke the file's syntax) and was redone correctly |
| `npm run build` | ✅ Builds (about 450 kB of JavaScript, 6 kB of CSS) |
| Real browser against the real backend | ✅ **21 of 21 checks** with headless Chromium, the real backend (`node src/server.js`), a real throwaway MongoDB 8.0.17 and the Vite dev server on `http://localhost:5173`, so CORS is covered too: an ordinary user refused and nothing stored; overview numbers and two drawn charts; all reports listed; details show the private storage place and the reporter's email; closing without a reason stopped; close then the report vanishes from the public list, reopen then it is back; own row says "This is you"; suspend then that person is refused on their very next request, reactivate then they work again; user search; reload keeps the login, sign out clears it; no sideways scrolling at tablet width; no console errors or failed requests. Screenshots were looked at (overview, reports, details, tablet width) |
| On the owner's laptop | ⏳ **Needs your laptop** ([SETUP_GUIDE.md](SETUP_GUIDE.md) Part 11: `npm ci`, `npm run dev`, open `http://localhost:5173`) |
| Photos in the dashboard | ⏳ Shown from their Cloudinary address; **never seen** with a real photo, because Cloudinary is not set up yet |

**Known limitations, accepted:** the dashboard cannot change a role (the API can); no Recovery, Analytics or Settings screens (the Claims screen came with Stage 11); the status chart only has the statuses that exist today; Chart.js is loaded as one 450 kB file (fine on a laptop). Not checked: Firefox and Edge (Chrome-based Chromium only), and keyboard-only use beyond focus outlines and Escape closing the pop-ups.

### The server prints the address to use on the phone, 2026-12-04
**Built and tested in the container.** When the backend starts it now lists the laptop's local-network addresses (`src/utils/lanAddresses.js`), for example `http://192.168.0.197:4000/api/v1/health   (Wi-Fi)`, because the phone check in [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 9.3 needs the right one and a laptop often has several. Loopback, IPv6 and "no network" (169.254) addresses are left out. Tested: 3 new tests, 3 planted bugs each caught, and the real server was started and printed its address. **Needs your laptop:** what Windows lists there (Wi-Fi, WSL and so on). The phone problem itself (owner-reported on 2026-12-03: "The server took too long to answer") is **not yet diagnosed**; I could not reach your computer to look.

### Stage 11, claims (backend), 2026-12-05
**Built and tested in the container** (small version, [DECISIONS.md](DECISIONS.md) D-051). New: the `claims` collection (`src/models/Claim.js`), `src/services/claimService.js`, `src/controllers/claimController.js`, `src/routes/claimRoutes.js`, `src/validators/claimValidators.js`, claim serializers, a 10-per-day claim limiter, and three administrator routes (`GET /admin/claims`, `GET /admin/claims/:id`, `PATCH /admin/claims/:id/review`) plus a claims count in `GET /admin/overview`. 44 new tests (`tests/claims.test.js`, 27, against a real throwaway MongoDB; `tests/claimValidators.test.js`, 17, no database): making a claim, the strict request shape, staff refused, own find refused, one waiting claim per person, the proof never in a list or a report view or shown to the finder, someone else's claim is a 404, withdrawing, the administrator's queue, detail and review (approve rejects the other waiting claims; reject needs a note and reopens the report), the daily limit. `test:db`: **579 of 579 pass** (32 suites). **9 deliberately planted bugs were each caught** (explanation leaking into the administrator list, anyone reading another person's claim, staff claiming, claiming your own find, approval leaving other claims waiting, a rejection not reopening the report, administrators allowed on the claimant routes, a rejection without a reason, withdrawing after approval). **Not built in the backend:** notifications, "more information" requests. The app screens and the dashboard page followed the same day (next section).

### Stage 11, claims (phone app and dashboard), 2026-12-05
**Built and tested in the container** (small version, [DECISIONS.md](DECISIONS.md) D-051). **Phone app (`mobile-app/`):** `src/api/claimsApi.js` (create, list mine, get mine, withdraw), `src/utils/claimValidation.js` (the same two rules as the server: 10 to 1000 and 10 to 2000 characters, no hidden control characters), `ClaimScreen` (why it is yours, and a private proof; a "claim sent" view afterwards), `MyClaimsScreen` (each claim with its status, the administrator's note, and **Withdraw claim** while it is waiting, after a confirmation), a claim status badge with readable colours, the screens registered in `AppStack`, a **This is mine** button on other people's found reports (it replaces the old "claiming opens in a later update" note; an item that is already approved or returned says "This item has already been claimed."; your own found report shows nothing), and a **My claims** button on Profile. The pretend server used by the tests (`tests/fakes/claims.js`) follows the same rules as the real one. **Dashboard (`admin-dashboard/`):** a **Claims** page (waiting claims first and oldest first, a status filter, 10 to a page), a side panel with the claimant's answers beside what the finder recorded privately and where it is kept, both people's contact details, a warning when other claims wait on the same item, **Approve** (optional note, for example where to collect it) and **Reject** (a reason is required), and a **Claims waiting** card and prompt on the Overview.

| Check | Result |
|---|---|
| `npm test` in `mobile-app` | ✅ **453 of 453 pass** (27 suites; 49 new). New: `claimValidation` (including a comparison with the real backend's validator, 12 cases), `claimsApi` (8: saved as waiting, the item moves to under verification, the proof never in a list, your own item 403, unknown item 404, a second waiting claim 409, an approved item 409, withdraw), `claimScreens` (18: the form, empty boxes, trimming, "claim sent", the server's refusal, field messages, no connection; My claims: empty, waiting, approved with its note, not approved with its reason, tapping a card, withdraw asks first, confirming, a failed withdraw, coming back shows a decision made meanwhile, Try again), the whole journey through the real screens, the Profile button, labels against the backend's list, and colour contrast |
| `npm test` in `admin-dashboard` | ✅ **53 of 53 pass** (12 new): the overview card and its button, the waiting list (oldest first, no proof in the list), the panel (the proof beside the finder's details, contacts, the other-claims warning), approve with a note, approve with no note (none sent), reject needs a reason, reject with one, rejecting the last waiting claim opens the item, the server's refusal shown inside the question, Escape closes the question before the panel, a decided claim has no buttons, the All filter, a missing claim |
| `npm run test:live` against the real backend and a real MongoDB | ✅ **23 of 23 pass.** The new check: one person claims another's found report; the second claim is refused (409); the list never carries the proof; the finder gets 404 on the claim and cannot claim their own report; nothing the finder can fetch contains the proof; the claimant can open their own claim; withdrawing reopens the report and a second withdrawal is refused; claiming again works; short answers name both boxes. The shape comparison now also covers claim replies, so the pretend server cannot drift from the real one |
| **Deliberately planted bugs** | ✅ **14 in the app, each caught** (the form sending when invalid, the body not trimmed, the minimum length one too low, the server's message hidden, Withdraw shown for every status, claiming allowed on an approved item, your own report claimable, the button opening the wrong screen, withdraw using the wrong HTTP method, a status with no name, a screen not registered, the Profile button going elsewhere, an unreadable badge colour, the pretend list leaking the proof). **12 in the dashboard, each caught** (the filter starting on All, Escape closing the panel under an open question, decision buttons on every claim, the proof hidden, the finder's private details hidden, the wrong HTTP method, the Overview button going to Reports, a rejection with no reason, Approve and Reject swapped, the menu entry missing, the claimant's contact hidden, the other-claims warning hidden). Each file was restored and checked identical afterwards |
| Real browser: the dashboard against the real backend and a throwaway MongoDB (headless Chromium) | ✅ **12 of 12 checks** on a clean database: the Overview shows 2 claims waiting and a button; the list has 2 claims, the older first, with no proof in it; the panel shows the claimant's proof beside the finder's private details and the warning about the other claim; approving with a pickup note closes the panel and says so; the other claim was rejected automatically with the note "Another claim for this item was approved."; a decided claim has no decision buttons; no console errors. The claimant then saw the claim as Approved with the note, and another person saw the report as Approved for return with no private fields. *The first run showed 4 failures that were not bugs: the live check had left its own waiting claim in the same database, so 3 claims were waiting instead of 2. The database was replaced and the run repeated.* The panel was also looked at in a screenshot |
| Real browser: the app's web build at phone size against the real backend | ✅ A new person searched, opened a found report (no private fields shown), saw **This is mine**, pressed Send with empty boxes (both messages shown), filled both boxes and sent (it showed "Claim sent"), My claims showed it as Waiting for review without the proof; the administrator approved it through the real API; a fresh visit to My claims showed **Approved** with the pickup note and no Withdraw button; no page errors. Sending a second claim on the same item showed "You already have a claim on this item." Screenshots checked by eye |
| Builds | ✅ `expo export --platform android` (2.6 MB Hermes bundle) and `--platform web` build; the dashboard's production build works |
| `npm run test:db` in `backend` | ✅ see the test plan entry for today (the backend did not change in this step) |

**Known limits, accepted for the prototype:** nobody is notified (the claimant sees the answer in My claims when they open it; the finder is not told that a claim exists); there is no "request more information" step; the claim form cannot be edited after it is sent (withdraw and claim again), and the app does not show the claimant their own proof again (the API does: `GET /claims/:id`); the status `UNDER_REVIEW` and `NEEDS_MORE_INFORMATION` have names but nothing sets them; the handover itself (collection and the `RETURNED` status) is Stage 13. The "Withdraw claim" confirmation uses the phone's own pop-up, which a web browser does not show, so that confirmation was tested in Jest only, not in the browser. **Not tried on a phone or on your laptop:** the whole claim flow with two phones and the dashboard ([SETUP_GUIDE.md](SETUP_GUIDE.md) Part 12.6).

### `check:photos` now tests a real upload, 2026-12-05
**Built and tested in the container.** Owner-reported: the real upload is refused by Cloudinary with `Request forbidden due to missing permissions (actions=["create"])`, even with a newly generated key, **while the old `check:photos` printed "Photo upload is ready"** (it only pinged Cloudinary, which proves the key and secret belong to the cloud but not that they may upload). `npm run check:photos` now also sends a real 1 pixel test picture through the server's own upload code, prints only the last four characters of the key in use, and says NOT ready with Cloudinary's reason when the upload is refused. When the real upload is refused it now also tries once with NO folder and says whether the key itself or only the folder `findit/items` is refused (owner confirmed the key in `.env` is already the new one). 8 tests, 8 planted bugs caught, `test:db` 535 of 535. **Cause found (owner-reported, from a read-only check run by Claude Code on the owner's laptop):** the key ending 6972 is not the account's Root key and has a limited role: Cloudinary allows it to read the cloud settings, pictures, folders and presets, but refuses `create` (upload) and refuses reading usage. Cloudinary's documentation says a key's roles are chosen when it is created, that the Root key always has full rights, and that roles can be changed in the Console on the free plan (Settings, API Keys, three dots, Assign Roles, **Master Admin**). **Fix confirmed (owner-reported, 2026-12-05):** after the owner gave the key the Master Admin role, `npm run check:photos` on the laptop stored the 1 pixel test picture (`findit/items/...`) and ended with "Photo upload is ready." So the server's signed upload to the real Cloudinary works. **A real photo from the phone then worked too** (owner-reported, from the backend window: `POST /api/v1/uploads/images 201 13983ms`, `POST /api/v1/items 201`, then the report opened with 200). The upload was slow (14 seconds; the app waits up to 60). **Still to look at on the phone:** the photo shown on the report and on the card in Search, choosing from the gallery, and a second phone seeing it. `check:photos` and SETUP_GUIDE Part 10.1 name this fix.

### Photo upload now reaches the server; the reason Cloudinary fails is shown, 2026-12-05
**Owner-reported on the phone:** after the SDK 58 fix the app shows "Uploading photo" and then "The photo could not be saved. Please try again.", which is the server's reply when the photo arrived but could not be stored in Cloudinary. So the phone-to-server part of photo upload works; the **cause on the Cloudinary side is not yet known**. The server now writes the reason in its window in both cases: `Cloudinary refused the upload: <Cloudinary's reason>` (already there) and the new `Could not reach Cloudinary: <short code>` (before, a network failure said nothing). 1 new test; `test:db` 527 of 527. **Needs your laptop:** read the backend window after a photo attempt and run `npm run check:photos`.

### Demo run on localhost, and two small app fixes, 2026-12-05
**Run in the container with a real browser** (the app's web build at phone size, the dashboard, the real backend, a throwaway MongoDB and the demo data; **not** the owner's laptop or phone, and no photos because Cloudinary is not reachable here). The demo story of [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 12.6 was driven end to end: the finder reports a found item through the form; another person finds it by search and sees the public details but **not** the private details or the storage place; the administrator sees the private details, the storage place and the reporter, closes the report with a reason; the other person's search no longer shows it; the administrator reopens it. **8 of 8 checks passed** before the fix below; the 9th (searchable again after reopening) exposed a gap that is now fixed.
- **Search again with the same words now refreshes** (before, tapping Search with unchanged words did nothing, so a report closed or reopened in the meantime stayed on screen until the words changed). 1 new test; the removal of the fix is caught.
- **The Welcome screen and the report form no longer promise matching or claims** (they are not built): the lines now say "Search what others have lost and found" and "Private details stay private: only you and administrators see them", and the form says "easier it is to recognise".
- 404 of 404 mobile tests pass. The rebuilt web version was **not** re-driven after the fix (the run was interrupted); the fix is covered by the new test.

### Photo upload fixed for Expo SDK 58, 2026-12-05
**Fixed in the container; not yet tried on the owner's phone** ([DECISIONS.md](DECISIONS.md) D-050). On the phone every photo failed with "Could not reach the server" while login and search worked, and the request log (below) showed the upload never arrived. Cause: SDK 58 replaces `fetch` with Expo's own, which refuses the old `{ uri, name, type }` file shortcut before sending. The app now attaches the photo as an `expo-file-system` `File` (new dependency; **run `npm ci` in `mobile-app`**). 403 of 403 mobile tests pass (1 new test, plus the pretend server now refuses what Expo refuses); the old shape put back is caught by the whole suite; the Android and web bundles still build. **Needs your phone** to confirm a real upload reaches Cloudinary. Fallback if it still fails: `EXPO_PUBLIC_USE_RN_FETCH=1` (D-050).

### The server prints one line per request (development only), 2026-12-05
**Built and tested in the container** ([DECISIONS.md](DECISIONS.md) D-049). Found while trying photos on the owner's phone: login and search worked but a photo upload showed "Could not reach the server" and the server window printed nothing. The log (`src/middleware/requestLogger.js`) shows whether a request arrived and how it ended. 6 new tests; `test:db` 526 of 526; 5 planted bugs each caught. **The cause of the photo failure is not yet known** (no real Cloudinary upload has been seen to work; the owner reports login and the database are fine). **Needs your laptop and phone** to read the new lines during a photo upload.

### Demo data and the demo-day checklist, 2026-12-04
**Built and tested in the container; the checklist itself has not been followed on the owner's laptop and phones** ([DECISIONS.md](DECISIONS.md) D-048, [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 12). `npm run seed:demo` adds two fake accounts and ten example reports; `npm run seed:demo -- --remove` takes exactly those away again.

| Check | Result |
|---|---|
| `npm run test:db` in `backend` | ✅ **520 of 520 pass** (28 suites; 12 new tests in `tests/demoData.test.js`). Default `npm test`: 309 pass, 211 skipped. The 402 mobile tests still pass |
| What the tests prove | ✅ Every example report passes the real report rules; running it twice adds nothing and keeps one password; the printed password logs in; other users find the examples through the real search and never see the private details; removing deletes only the demo accounts and their reports (a real person whose email merely contains "demo" survives) |
| Planted bugs | ✅ **10 of 10 caught** (9 at the first attempt; the tenth, a removal that matched any email containing "demo", exposed a gap, which a new test closed) |
| The real command | ✅ Run end to end against a real throwaway MongoDB: add, add again, log in, search, remove |
| On the owner's laptop and phones | ⏳ **Needs your laptop and your phones** (Part 12): the firewall rule, the hotspot, real photos through Cloudinary and the two-phone run have not been tried |

**Known limitations, accepted:** the examples have no photos (the owner adds a photo live, which also shows the upload working); `seed:demo` refuses to run in production mode on purpose.

### Plain-English comments on every code file, 2026-12-03
**A change to the code files that adds comments only** ([DECISIONS.md](DECISIONS.md) D-044). No feature was added or changed, so no stage moved.

| Check | Result |
|---|---|
| What was added | **165 files, 4,858 comment lines, 0 lines changed or removed** (`git diff --shortstat 00c0a97..HEAD`: 165 files changed, 4,858 insertions). Backend source and scripts: 47 files, 1,207 lines. Backend tests: 29 files, 717 lines. Mobile app code (`App.js`, `index.js`, `src/`): 54 files, 1,798 lines. Mobile tests, the pretend server and the live test: 35 files, 1,136 lines. The commit message of `2dba4e1` says "987" for the backend tests; the true figure is **717** |
| Comment-only proof | ✅ For every changed file, the syntax tree before and after (comments removed) was compared with a throwaway script (kept outside the repository): identical in all 165 files, 0 problems |
| `npm run test:db` in `backend` | ✅ **425 of 425 pass** (real throwaway MongoDB), run after the backend comments were added |
| `npm test` in `mobile-app` | ✅ **387 of 387 pass** (23 suites), run after the last batch |
| `npx expo export --platform android` and `--platform web` | ✅ Both still bundle (run after the app and screen comments; the test files are not part of the bundle) |
| `npm run test:live` (the live test) | ⏳ **Not re-run** after its comments were added (it needs a running backend and database). The syntax-tree check shows it is unchanged apart from comments |
| The phone | ⏳ Still pending, as before |

### Comments on older code that was missed, 2026-12-05
**A change to the code files that adds comments only** ([DECISIONS.md](DECISIONS.md) D-044). No feature was added or changed, so no stage moved. After the claims work, a scan for statements with no comment above them found gaps in older code (the 2026-12-03 pass had left second and third statements under one comment, inline handlers and similar). They are now filled.

| Check | Result |
|---|---|
| What was added | **51 files, 236 lines added, 17 lines removed.** The 17 removed lines are not code being changed: 14 are one-line handlers that were written out over several lines so each statement can carry its comment (4 on the dashboard's Reports page, 5 on its Users page, 1 retry button in the app, 1 in the photo check script, 3 in two test helpers), 1 is a comment that sat below its line and was moved above it, 1 is an old comment that was in the wrong place (replaced by a correct one) and 1 is a comment reworded. Backend source and scripts 16 files, backend tests 4, app code 11, app tests 5, dashboard code 12, dashboard tests 3 |
| Comment-only proof | ✅ For every changed file, the syntax tree before and after (comments and positions removed) was compared with a throwaway script (kept outside the repository): **identical in all 51 files**. The comparison was shown to work: a one-digit change planted on purpose (a status code 429 turned into 428) was reported as a difference, then undone |
| Comment scan | ✅ **0 statements without a comment** in `backend/src`, `backend/scripts`, `mobile-app/src` and `admin-dashboard/src`, in the pretend servers and test helpers, and at the top level of every test file (imports and setup). Inside individual tests, steps that share the comment above them are left as they were, which D-044 allows ("plus the key steps") |
| `npm run test:db` in `backend` | ✅ **581 of 581 pass** (real throwaway MongoDB), run after the last change |
| `npm test` in `mobile-app` | ✅ **453 of 453 pass** (27 suites) |
| `npm test` and `npm run build` in `admin-dashboard` | ✅ **53 of 53 pass**; the production build works |
| `npm run test:live`, and the Android and web bundles | ⏳ **Not re-run** after this pass (they need a running backend, or Expo). The syntax-tree check shows the app code is unchanged apart from comments |
| The phone and the laptop | ⏳ Still pending, as before |

### Six study manuals (PDF) for the six group members, 2026-12-05
**Documentation only: no stage moved and no application file was changed** ([DECISIONS.md](DECISIONS.md) D-052). The owner asked for one professional PDF study manual per group member so that each member can explain their own part of the project to the lecturer. The six PDFs are in [`PROJECT_DOCUMENTATION_PDFS/`](../PROJECT_DOCUMENTATION_PDFS/) (nothing else is in that folder) and the program that makes them is in [`manuals-generator/`](manuals-generator/) (see its README).

| Member | Area | Files | Code lines | Pages |
|---|---|---|---|---|
| 1 Collins Samuel Felix (24/0470) | Backend platform and request pipeline | 25 | 1057 | 137 |
| 2 Ahubaluezeama Chiemelie David (24/1051) | Accounts and security | 33 | 1318 | 170 |
| 3 Akinsanya Pius Omowunmi (24/1633) | Reports, search and photos (server side) | 20 | 1171 | 149 |
| 4 Ajiroba Pelumi Marvellous (24/0392) | Reports on the phone | 16 | 1302 | 146 |
| 5 Anumba Chike David (24/0744) | Claims and administration | 21 | 1408 | 160 |
| 6 Omoogun Efioshomoshi Ajayi (24/2336) | Front-end foundations | 38 | 1431 | 147 |

Each manual has 22 chapters and an appendix: the area and its workflow, every owned file with a line-by-line table, diagrams, the concepts used, technical decisions, how it connects to the other five areas, limits, a section on how to explain the work to the lecturer (and how to explain code without memorising it), 56 to 61 examination questions with answers, code-tracing exercises, a glossary and a revision checklist. The 153 application files (server, scripts, phone app, dashboard) are shared out with no file in two areas and none left out; the appendix of every manual shows the whole table.

| Check | Result |
|---|---|
| Built | ✅ All six PDFs built together by `python3 build_manuals.py`. Every page of every PDF is A4 (read from the files), and the folder holds exactly six files |
| Automated text checks | ✅ Every chapter and the appendix are in all six; every file a member owns appears in that member's manual; no missing-glyph characters; every name and matriculation number is spelled as supplied; no page is nearly empty |
| Line numbers | ✅ **360 code rows picked at random (60 per manual) were compared with the real files: all 360 carry the correct line number** (two of them are JSX tags that the table splits over two lines; the number is still right). Line numbers are read from the files at build time |
| Worked examples | ✅ A checking script confirmed that every "memorise" example and tracing exercise quotes code that occurs exactly once in the named file. It also showed examples that stopped before the end of a statement; those were lengthened and the build was run again |
| Pages looked at | ✅ A sample of rendered pages from every manual was looked at (cover, contents, ordinary text, code tables, tables, diagrams, questions, appendix). This found and fixed: raw backtick marks in a few headings and inside quoted comments, one heading left alone at the bottom of a page, four stray `*word*` marks, and comment text leaking into the generated notes |
| `npm run test:db` in `backend` | ✅ **581 of 581 pass** (real throwaway MongoDB), run before the commit. No application file was changed, so the phone-app and dashboard tests were not re-run for this change |
| **Not done** | ⏳ **Nobody has read all 900 pages end to end**, and none of the group members has used the manuals yet. The explanations are partly hand-written and partly generated (below), so a member may find a sentence that could be clearer; tell the assistant and the generator can be fixed and run again |

**What the manuals are and are not (honest limits).**
- The line-by-line table has one row per **statement**. The comment lines above a statement are merged into its explanation, so blank and comment-only lines do not get rows of their own.
- Each explanation combines the code's own plain-English comment, notes derived from the syntax tree, and short glossary notes the first time a term appears. It is not a hand-written sentence for every line. The workflows, decisions, questions and tracing exercises were written by hand from the code; roughly half of the questions (25 to 29 per manual) are generated from the real code (which function does what, who loads whom).
- The tests are not documented line by line, only the application code, scripts and styles.
- The six manuals are fair by file count, responsibility and code lines, but not identical: they range from 16 to 38 files and from 1057 to 1431 code lines, because the project's front-end files are small and its server files are large.
- The manuals describe only what exists. They state the real gaps: no password reset or refresh tokens, rate limits kept in memory, no automatic matching, notifications, hand-over step or audit log, no review step for claims, no transaction around claim approval, photos never deleted from Cloudinary, and the claim and edit screens not yet tried on a phone.
- Group members' GitHub access is **not** part of this change: adding collaborators could not be done from the cloud session (see the owner's note in the chat). It is a manual step in GitHub: Settings, Collaborators, Add people.

### Repository clean-up: commit messages, branch name and rules file, 2026-12-05
**No code, document content or stage changed** ([DECISIONS.md](DECISIONS.md) D-053). At the owner's request the assistant's name was taken off the front of the GitHub repository: the `Co-Authored-By: Claude` and `Claude-Session` lines were removed from 54 commit messages, the only branch `claude/beautiful-clarke-jsqjs1` was renamed `main`, and `CLAUDE.md` moved to `.claude/CLAUDE.md`. The documents still say the project was built with an AI assistant, because that is true.

| Check | Result |
|---|---|
| Backup before the change | ✅ A full copy of the old history (a Git bundle, verified) and a snapshot of the files were made outside the repository, in the cloud session. The owner's laptop copy is a second backup |
| Only messages changed | ✅ **All 56 commits compared one by one (old against new): 0 differences** in the files, the author, the committer and both dates. The messages differ only by the two removed lines. The old and new latest commits have the **same file tree** (an empty `git diff`) |
| Trailers left in history | ✅ 0. Nine messages still say "Claude Code" in plain text where they describe who ran a check (left as they were) |
| Commit ids in the documents | ✅ The ids quoted in `DECISIONS.md`, `IMPLEMENTATION_STATUS.md` and `TEST_PLAN.md` were replaced from the old-to-new list (20 lines changed); none of the old ids is left in the documents. The study-manual PDFs were built again so their cover shows the new id of the last source commit |
| `npm run test:db` in `backend` | ✅ **581 of 581 pass** |
| `npm test` in `mobile-app` and in `admin-dashboard` | ✅ **453 of 453** and **53 of 53 pass** |
| Documentation checker | ✅ All links, anchors, decision references and endpoint counts pass |
| The branch rename and the laptop re-sync | ✅ The owner renamed the branch to `main` on GitHub (confirmed from the cloud session: `main` is the only branch and the default) and re-synced the laptop with the steps in [SETUP_GUIDE.md](SETUP_GUIDE.md) section 1.6 (owner-reported: `On branch main`, up to date with `origin/main`, working tree clean) |
| The moved rules file | ✅ A new cloud session loaded `.claude/CLAUDE.md` automatically at its start (it appeared in that session's start-up instructions). ⏳ **Needs your laptop:** a Claude Code session in VS Code on the laptop has not been tried; if it does not know the project's rules, move the file back to the top folder |
| **Public repository** | ⚠ The repository is public. GitHub may keep the old commits reachable by their ids for a while, and anyone who cloned or forked before today still has them. The study manuals in `PROJECT_DOCUMENTATION_PDFS/` carry the six members' names and matriculation numbers; making the repository private (GitHub, Settings, General, Danger Zone) would keep those from the public. This was **not** changed |

## 5. Known issues and open decisions

| ID | Item | Decide / fix at |
|---|---|---|
| Network (owner), resolved | The MTN MiFi could not reach Atlas. **Cause confirmed on 2026-12-01:** the MiFi does **not** block the database port; its public address changes, and Atlas refuses an address that is not on its Network Access list (the secure handshake fails with `TLS alert internal error`, which `check:db` reports as "did not answer in time"). Fix used: *Allow Access from Anywhere* in Atlas Network Access while the address keeps changing (to be tightened in Stage 16). After that the MiFi works. A `MONGODB_TIMEOUT_MS` setting exists for slow connections | Owner, ongoing; tighten at Stage 16 |
| Server window stopping (watch) | `npm run dev` returned to the prompt by itself twice, silently. If it recurs, run `$LASTEXITCODE` right after it stops and report the number. `npm start` (no watch mode) is the steadier way to run it for testing | When it recurs, or in Stage 8 |
| **Demo network plan** | **A checklist now exists: [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 12 (phone hotspot, firewall rule, Chrome address check, recorded fallback).** Not yet rehearsed. The final demonstration needs the laptop to reach Atlas. Options to settle before Stage 20: a stable Wi-Fi or a hotspot that is known to work, or a local MongoDB on the laptop as an offline fallback (the app only needs a different `MONGODB_URI`; the Windows test copy is large, so this would be prepared deliberately). Ordinary app users will never connect to Atlas themselves, only the backend does | Stage 17 |
| Spam | Any logged-in user can create unlimited reports; only the general per-address limit applies ([SECURITY_PLAN.md](SECURITY_PLAN.md) risk 14) | Stage 12 or 16 |
| D-019 | Expo SDK 58 was chosen from the owner's report that their Expo Go supports it ([DECISIONS.md](DECISIONS.md) D-019). **Confirmed** on 2026-11-25: the app opened in the owner's Expo Go (owner-reported) | Closed |
| Phone to laptop (Stages 7 and 8) | **Not working on 28 November**: Expo Go showed `Failed to download remote update` (the phone could not fetch the app from the laptop; cause not yet found). It worked for the Expo connection in 7a (owner-reported). Stage 8 adds a second door, the server on port 4000, so Part 9.3 has a test for it. The laptop's Wi-Fi is classed **Public** and has a campus-style address (`10.128.1.226`, a wide `/23` network). Windows may block the phone, and some campus Wi-Fi stops devices talking to each other. Fallbacks, in order: allow Node through the firewall, use the phone's hotspot, or Expo's tunnel mode. **Checked on 2026-12-01:** the firewall is **not** the blocker (Node is already allowed in on Private and Public networks). On the owner's own MTN MiFi (`192.168.0.197/24`) both doors answer on the Wi-Fi address from the laptop; whether the phone reaches them is the pending phone check | Part 8 of the setup guide; Stage 8 |
| Audit | **Backend:** 18 moderate advisories in Jest's dev-only dependency chain (production dependencies: 0). **Mobile app:** `npm audit --omit=dev` lists 4: `react-server-dom-webpack@19.3.0` (critical, React Server Components servers; an unused test-time companion of `jest-expo`, not in the app, and Expo SDK 58 pins React so 19.3.1 cannot be used) and `minimatch` (3 moderate, in Expo's command-line tools; the offered fix downgrades Expo to 52 and was refused). On the laptop, `npm ci` printed 23 vulnerabilities (22 moderate, 1 critical), which counts the same findings plus Jest's test tooling. See [DECISIONS.md](DECISIONS.md) D-039. **New on 2026-12-01:** `npm audit` in `mobile-app` now also lists **`cross-spawn` 7.0.6 as critical** (command injection on Windows when starting batch files; affected `>=7.0.0 <7.1.0`). It was already in the lock file before the web preview was added (Expo's command-line tools and Jest use it; the backend has it through Jest), so the advisory is newly published, not caused by that change. Both are development tools only, not part of the app. After adding the web preview the count is 22 (20 moderate, 2 critical) | Stage 16 |
| Risks 10 to 12 | Rate-limit counters in memory; no per-account lock-out across addresses; hosting behind a proxy needs `trust proxy` ([SECURITY_PLAN.md](SECURITY_PLAN.md) section 4) | Stages 16 and 17 |
| Atlas user | Narrow the `findit_app` role from "read and write to any database" to the `findit` database only | Stage 16 |

## 6. What exists in the repository

```text
.claude/CLAUDE.md               Standing instructions for the AI assistant (carries between sessions; moved here from the top folder, D-053)
README.md, .gitignore
backend/
  package.json, package-lock.json, .env.example, .gitignore, README.md
  src/config/                   env.js (validated settings; secrets hidden), db.js, constants.js, campusLocations.js (the places)
  src/models/                   User.js, Item.js, index.js (initModels)
  src/validators/               fields.js, authValidators.js, userValidators.js, itemValidators.js, adminValidators.js (Zod, strict)
  src/middleware/               authenticate, authorize, validate, rateLimiters, cors, notFound, errorHandler, requestLogger
  src/services/                 passwordService, tokenService, authService, userService, adminSeedService, itemService, adminService, demoDataService, itemSearch, statusRules, index
  src/controllers/, src/routes/ health, auth, users, items, uploads, admin, meta
  src/utils/                    ApiError, respond, serializers
  src/app.js, src/server.js
  scripts/                      checkDatabase, checkPhotos, testWithDatabase, generateSecret, seedAdmin, seedDemo
  tests/                        581 tests (+ setup/ and helpers/)
documentation/                  All documents (kept up to date in every stage)
documentation/postman/          FINDIT.postman_collection.json (35 requests, 64 checks)
```

```text
mobile-app/                     Expo SDK 58 (JavaScript). Started in Stage 7
  App.js, app.json, package.json, package-lock.json
  src/theme/                    colors, spacing, typography, statusColors, navigationTheme
  src/components/               Screen, Button, TextField, SelectField, ChoiceChips, DateField, SwitchRow, ReportForm, ItemCard, StatusBadge, Chip, Notice, Logo, StateViews
  src/screens/                  Welcome, Login, Register, Home, Search, ItemDetails, Report, EditReport, MyReports, Profile, EditProfile, ChangePassword
  src/navigation/               RootNavigator, AuthStack, AppStack, MainTabs
  src/context/, src/hooks/      AuthContext; useOptions, useReportForm
  src/api/                      client, config, tokenStore, ApiError, authApi, itemsApi, metaApi, systemApi (REAL requests since Stage 8)
  src/utils/                    validation, itemValidation, format, labels, place
  tests/                        404 tests (+ helpers/, fakes/ = the pretend server, live/ = the real-backend checks)
```

```text
admin-dashboard/                React + Vite website (JavaScript, plain CSS, Chart.js). Stage 12
  index.html, vite.config.js, package.json, package-lock.json, .env.example
  src/api/                      client (the one place that talks to the backend), adminApi
  src/context/                  AuthContext (sign-in), OptionsContext (campus place names)
  src/pages/                    LoginPage, OverviewPage, ReportsPage, UsersPage
  src/components/               Layout, ReportsTable, ReportDetail, ActionDialog, ChartCanvas, Pagination, StatCard, Badge, Notice
  src/utils/                    labels, useLoad, useDebounced
  src/styles/                   variables.css (the design tokens), app.css
  tests/                        53 tests (+ fakeApi.js = the pretend backend)
```
