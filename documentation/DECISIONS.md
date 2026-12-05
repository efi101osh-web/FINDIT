# FINDIT: Decision Log

Every significant technical decision, with the reason, so you can explain and defend it (and change it knowingly). **Status:** `Accepted` = decided; `Open` = to be decided at the named stage.

Decisions that depart from your brief are marked ⚠️. You can overrule any of them.

---

## D-001: Discard the supplied frontend; start clean
**Status:** Accepted (Stage 1)
**Decision:** The uploaded `findit-frontend` zip is not used as code or as a base.
**Why:** It is a TypeScript + Tailwind single-page *website* with no backend, no login and no claims, using a blue brand and publishing reporters' email addresses. Your brief requires JavaScript, React Native, plain CSS, a purple brand, private contact details and an admin-verified claim process. Almost nothing could be reused, and adapting it would be slower than building to the brief.
**Kept as inspiration only:** the item-card layout, filter chips, empty state and toast idea, rebuilt in React Native and plain CSS. Nothing from the zip is in the repository.

## D-002: One repository with three apps and a documentation folder
**Status:** Accepted
**Decision:** `backend/`, `mobile-app/`, `admin-dashboard/`, `documentation/` in one repo, each app with its own `package.json`.
**Why:** One place for a solo developer to manage and one history to show. No workspace tooling needed.
**Alternative rejected:** separate repositories (more overhead, no benefit for one person).

## D-003: Free-tier infrastructure only
**Status:** Accepted
**Decision:** MongoDB Atlas free cluster, Cloudinary free plan, laptop-hosted backend for development and demo, Expo Go, GitHub.
**Why:** Your requirement is that storage and hosting are free. Limits are re-checked at sign-up because free plans change.
**Consequence:** Online hosting of the backend (optional) uses a free tier that sleeps when idle. The final demo is therefore planned to run locally.

## D-004: Three roles; staff accounts are made by seed or promotion
**Status:** Accepted
**Decision:** `user`, `admin`, `recovery_officer`. Public registration can only create `user`. The first admin comes from a seed script. After that, an administrator promotes a registered user.
**Why:** Matches your brief (the officer role was optional, and it is cheap once role middleware exists) and removes any public path to admin rights.

## D-005: JWT holds only the user ID; the user is reloaded on every request
**Status:** Accepted
**Decision:** The token proves *who*. Role and account status are read from the database each time.
**Why:** A suspension or role change takes effect immediately, with no token blacklist.
**Cost:** One extra small database read per request.
**Known limitation:** Logout is client-side only (see [SECURITY_PLAN.md](SECURITY_PLAN.md) section 4).

## D-006: ⚠️ `bcryptjs` instead of native `bcrypt`
**Status:** Accepted
**Decision:** Use the `bcryptjs` package, which implements the same **bcrypt algorithm** in pure JavaScript.
**Why:** The native `bcrypt` package must compile or download a binary, which is a common source of install failures on Windows and some hosting. `bcryptjs` installs everywhere. For a campus-scale app the speed difference is irrelevant.
**Consequence:** Hashes are standard bcrypt hashes. Switching to the native package later requires no data migration.

## D-007: Zod for input validation
**Status:** Accepted
**Decision:** Strict Zod schemas (unknown fields rejected) validate every body, query and parameter set.
**Why:** The schemas read like plain descriptions of the data, are reused across endpoints, and strictness is what blocks mass assignment (such as sending `role`) and operator injection.
**Alternative considered:** `express-validator` (chain-style rules). Fine, but harder to read for large objects.

## D-008: Image upload goes through the backend (two steps)
**Status:** Accepted
**Decision:** The app uploads to `POST /uploads/images`; the backend checks and forwards to Cloudinary; the app then sends the returned `url`/`publicId` with the report. The backend verifies the URL belongs to our Cloudinary account.
**Why:** Keeps Cloudinary secrets out of the app, and puts all file checks in one place.
**Alternative rejected:** letting the phone upload straight to Cloudinary with an unsigned preset (weaker control, abusable).

## D-009: Private data is protected twice
**Status:** Accepted
**Decision:** Private fields are `select: false` in the models *and* removed by whitelist serializers. The reporter's identity is never in item responses. Clients get only `isMine`.
**Why:** One mistake should not cause a leak. Tests assert the absence of private fields.

## D-010: User-facing match scores use public fields only
**Status:** Accepted
**Decision:** The score a user sees comes only from public fields. Comparison of private details and claim evidence is computed for **administrators only**.
**Why:** If private details influenced a score users can see, a dishonest person could file fake lost reports and read the score as an oracle to guess a found item's secret details.
**Consequence:** Matching quality is slightly lower, in exchange for much better anti-fraud protection.

## D-011: Escaped-regex search instead of MongoDB `$text`
**Status:** Accepted
**Decision:** Keyword search uses a case-insensitive regex built from **escaped** user text over title, description, brand and location.
**Why:** `$text` does not match partial words (typing "head" would not find "headphones"). Regex works for campus-scale data. Escaping makes user text harmless.
**Scaling path:** MongoDB Atlas Search, if the dataset ever outgrows this.

## D-012: Mobile uses a `fetch` wrapper and Context API: no Axios, no Redux
**Status:** Accepted
**Decision:** One small `api/client.js` wrapper. Context only for the logged-in user and token.
**Why:** Fewer dependencies and less to learn, while meeting your brief ("Fetch or Axios", "Context API where appropriate"). Each screen loads its own data.

## D-013: Backend CommonJS; mobile and dashboard ES modules
**Status:** Accepted
**Decision:** The backend uses `require`. The clients use `import`.
**Why:** CommonJS keeps Jest and Supertest simple. The clients' toolchains use ES modules by default. All code is JavaScript, as required.

## D-014: Browsing requires login; closed reports are never public
**Status:** Accepted
**Decision:** All `/items` endpoints need a token. `CLOSED` reports are visible only to their reporter and administrators.
**Why:** The system is for campus members. Requiring login lets us rate-limit per user and stops anonymous scraping of lost-and-found data.

## D-015: One `items` collection for lost and found
**Status:** Accepted
**Decision:** A single collection with `reportType`.
**Why:** The two kinds share nearly all fields and are compared together. See [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

## D-016: Claim rules that protect the process
**Status:** Accepted
**Decision:** Only role `user` can claim; staff cannot (conflict of interest). One active claim per user per item. Approving a claim auto-rejects other active claims on that item. Claims are made on FOUND items only.
**Why:** Prevents self-approval, spam and ambiguity about who receives the item.

## D-017: Backend port 4000
**Status:** Accepted
**Why:** macOS reserves port 5000 for AirPlay on recent versions. 4000 is free on most machines and is configurable via `PORT`.

## D-018: Test database strategy
**Status:** Accepted (Stage 3). *Resolves the question left open in Stage 1.*
**Decision:** Tests that need a database run against a **real MongoDB** started on the machine running the tests (`mongodb-memory-server-core`, MongoDB 8.0.17, in memory, thrown away afterwards). It never touches Atlas. Plain `npm test` **skips** those tests and says so. `npm run test:db` runs them. In the coding container the assistant always runs `npm run test:db`. A separate, read-only `npm run check:db` checks the real Atlas connection from the owner's laptop.
**Why:** Mocking the database would give false confidence. The test copy of MongoDB is a one-time download of about 99 MB on Linux but **500 to 800 MB on Windows** (the Windows files include debugging data, for every version), so it is not forced on the owner's laptop. If `test:db` is requested and the database cannot start, the run **fails**. It never silently skips.
**Rule that stays:** any check that could not be run is labelled "needs your laptop". It is never reported as passed.
**Consequence:** Atlas itself (accounts, network allow-list, the real cluster) can only be verified on the owner's laptop, because the container cannot reach it.

## D-019: Expo SDK version
**Status:** Accepted (Stage 7). **Chosen: Expo SDK 58** (React Native 0.88.1, React 19.3.0). *Confirmed on 2026-11-25: the app opened in the owner's Expo Go (owner-reported).*
**Issue:** Expo Go on your phone only runs projects built for the SDK it supports, and the newest Expo Go opens only the newest SDK.
**Decision:** the owner reported that their Expo Go supports SDK 58, and Expo's own release notes say SDK 58 (15 October 2026) is the current one that the store version of Expo Go is meant to open. The project was created for SDK 58. If Expo Go ever says the project is for an incompatible SDK, the project is recreated for the SDK it names; the screens and logic would carry over unchanged.

## D-020: `mobile-app/` and `admin-dashboard/` are created by their own tools, later
**Status:** Accepted (Stage 2)
**Decision:** Stage 2 creates only `backend/`. The mobile app (Stage 7, Expo) and the dashboard (Stage 12, Vite) are generated by their official tools when their stage starts.
**Why:** Those generators refuse, or ask to wipe, a folder that already contains files. Creating placeholder folders now would only get in their way.

## D-021: Express 5, so no `asyncHandler` helper
**Status:** Accepted (Stage 2)
**Decision:** Use the current Express (5.3.0). It forwards errors from `async` functions to the error handler automatically (proved by a test), so the planned `utils/asyncHandler.js` wrapper is not needed and has been removed from the plan. Also dotenv 18, Jest 30, Supertest 7.
**Why:** Less code and one fewer thing for a beginner to remember to wrap every route in. All of these support Node 22.
**Consequence:** Jest 30 supports Node 22 and 24 but **not** Node 23, so the project asks for Node `^22 || >=24`. Verified on Node 22.23.5 (Linux) and Node 24.20.0 (Windows).

## D-022: `node --watch` instead of nodemon
**Status:** Accepted (Stage 2)
**Decision:** `npm run dev` uses Node's built-in `--watch` (verified: it restarts when a file changes).
**Why:** No extra dependency to install, update or audit.

## D-023: Commits are authored as the project owner; `CLAUDE.md` carries the rules
**Status:** Accepted (Stage 2)
**Decision:** Git commits carry the owner's name and email as author, with a `Co-Authored-By` trailer for Claude. A `CLAUDE.md` file at the repo root records the owner's standing instructions so that any new session starts with the same rules.
**Why:** The owner wants authorship on the work for the academic record. Sessions do not remember earlier chats, but they do read `CLAUDE.md`.
**Note:** Commit author details are visible to anyone who can see the repository. The owner chose which email to use. GitHub also offers a private "noreply" address if they prefer.
**Update, 2026-12-05:** the `Co-Authored-By` trailer for Claude was dropped at the owner's request, and `CLAUDE.md` now lives in `.claude/`. See D-053.

## D-024: A `findit` cloud environment allows one extra download host
**Status:** Accepted (Stage 3)
**Decision:** A personal environment named `findit` (network: package registries as before, plus `fastdl.mongodb.org`) was created at the owner's approval, so the assistant can download the test copy of MongoDB. Other projects stay on the Default environment.
**Why:** The Stage 1 check showed that host returned 403 from the container's network policy. Atlas itself uses a different kind of connection that the container's network cannot carry, so that stays blocked.

## D-025: Database name is a setting; the connection string is handled as a secret
**Status:** Accepted (Stage 3)
**Decision:** `MONGODB_DB_NAME` (default `findit`) chooses the database inside the cluster, so the owner can paste Atlas's connection string unedited (apart from the password). The connection string is stored as a non-enumerable property of the config (printing or JSON-ing the config cannot reveal it), error text is redacted of the password in both encoded and decoded form, and placeholders such as `<db_password>` are refused with a plain explanation. Settings validation never reads a file, so tests cannot touch a developer's real `.env`.
**Why:** Beginners commonly leave placeholders in, mis-encode passwords, or paste secrets into chats. These guards turn each into a clear message.

## D-026: A test-only workaround for the MongoDB driver under Jest
**Status:** Accepted (Stage 3)
**Finding:** The driver (7.8) loads Node's `os` module through a dynamic `import()`, which Jest's sandbox does not support. Inside Jest the driver then sends an empty handshake and MongoDB answers *"Missing required sub-document 'driver'"*. Confirmed: the same code connects fine in plain Node with both MongoDB 8.0.17 and 8.2.6.
**Decision:** Tests pass the driver's `runtimeAdapters: { os }` option through `tests/helpers/database.js`. The application code does not use it (the driver marks the option experimental, and real Node does not need it).
**Consequence:** Any future test that connects must use the helper (`connectTestDatabase`).

## D-027: Library versions chosen in Stage 3
**Status:** Accepted
Mongoose 9.12.3 (driver 7.8.0), Helmet 8.3.0, cors 2.8.6, mongodb-memory-server-core 11.4.0. All support Node 22 and 24. Mongoose 9 is a recent major version, so each Mongoose feature used from Stage 4 is verified by a test against the real database instead of assumed from older versions.

## D-028: Atlas database access: a limited user, either connection-string form
**Status:** Accepted (Stage 3)
**Decision:** The app connects as a dedicated Atlas user `findit_app` with the built-in role **Read and write to any database**, never as the Atlas Admin user that the quick setup creates automatically (which is deleted). Both the `mongodb+srv://` and the longer three-server `mongodb://` connection strings are supported (Atlas showed the second form to the owner). The role will be narrowed to the `findit` database only in the Stage 16 security review.
**Why:** Least privilege: if the connection string ever leaks, the damage is limited. Atlas's quick setup creates an admin user and shows its password on screen, and the owner pasted a password into chat once. That password was rotated, and the guides now explain how to do this and to mask secrets when asking for help.

## D-029: Authentication design (Stage 4)
**Status:** Accepted
**Decision:**
- **Tokens:** JWT, HS256 pinned, issuer `findit-api`, containing only the user id. The user (role, status) is reloaded from the database on every request. Default lifetime 7 days, at most 30 (tokens cannot be revoked). No refresh tokens. Logout is the app deleting its token.
- **Passwords:** `bcryptjs`, cost 12 by default (about 0.3 s on the build machine, probably 0.7 to 1 s on the owner's laptop), configurable from 4 to 15 and never below 10 in production; tests use 4. New passwords: 8 to 72 bytes with a letter and a number. Existing passwords are never trimmed or altered.
- **Login:** the same reply for an unknown email and a wrong password, and an unknown email still pays for a full password check. A suspended account is only revealed after the correct password.
- **Emails** are trimmed and lower-cased, and unique in the database. An optional `ALLOWED_EMAIL_DOMAINS` list can restrict sign-up to campus addresses.
- **Roles:** public sign-up always creates `user`. The first administrator comes from `npm run seed:admin`, which never changes an existing account's password.
**Why:** each choice closes a specific attack (forged tokens, stale permissions, account enumeration, timing leaks, self-made admins). See [SECURITY_PLAN.md](SECURITY_PLAN.md).
**Accepted limitation:** a password change does not invalidate tokens already issued (they expire).

## D-030: Rate limiting counts FAILED logins per address and email
**Status:** Accepted (Stage 4). *Replaces the first design in the API contract (10 requests of any kind per address per 15 minutes).*
**Finding:** the first design would have locked the owner out after about ten Postman clicks, and would lock a whole campus behind one shared address after ten logins. It also let a correct login use up the budget.
**Decision:** three limiters, counted in memory: general (600 per address per 15 minutes); login (10 **failed** attempts per address **and** email per 15 minutes, correct logins never count, and the lock-out also refuses the correct password); sign-up (20 per address per hour). All are tunable in `.env`.
**Why:** one account's guessers are slowed without punishing other people on the same Wi-Fi.
**Consequences:** see accepted risks 10 to 12 in the security plan.

## D-031: `req.valid` and strict schemas
**Status:** Accepted (Stage 4)
**Decision:** the validation checkpoint puts cleaned data in `req.valid.body` (never overwriting `req.body` or `req.query`, which are read-only in Express 5), and controllers read only that. Schemas are strict (unknown fields are refused), clean first and then check (`trim().toLowerCase().pipe(z.email())`: in Zod 4, `z.email().trim()` would check the format before trimming), and run "at least one field" or "must differ" checks only when nothing else is already wrong (`when`), so a forbidden field is not also reported as "send at least one field".
**Profile photo:** `profileImage` is not accepted by `PATCH /users/me` until image upload exists (Stage 9), because a photo link must be checked against our own Cloudinary account.

## D-032: Postman collection is the manual-test tool
**Status:** Accepted (Stage 4)
**Decision:** `documentation/postman/FINDIT.postman_collection.json` holds ready-made requests with built-in checks. Every stage that adds endpoints extends it. It was verified by running it with Newman (Postman's command-line runner) against a live server (10 requests, 17 checks, 0 failed; one optional admin request was added afterwards).
**Why:** it lets the owner exercise and demonstrate the API with clicks, and it doubles as living documentation.

## D-033: A place is a zone plus a detail, and it is only a hint
**Status:** Accepted (Stage 5). *Replaces the Stage 1 plan for one flat list of placeholder "general locations".*
**Finding:** the owner pointed out that items get moved from place to place, and supplied the real Babcock University names: many halls, many churches, several auditoriums, plenty of libraries and classrooms. One flat list of about 100 names would be unusable on a phone and would make the library and classrooms impossible to describe.
**Decision:** a person first picks a **zone** (15 of them, such as male halls, female halls, churches, library, classrooms, auditoriums, cafeteria, gates). Each zone then asks for a detail in one of three ways: `LIST` (pick the hall or church), `REQUIRED_TEXT` (type which library or class number), or `OPTIONAL_TEXT`. Every list ends with "Not sure which", and there is a "Not sure, or somewhere else" zone. The report stores `generalLocation` (the zone code) and `locationDetail`. The whole definition lives in **one file**, `backend/src/config/campusLocations.js`, served to the apps by `GET /meta/options`, so adding a hall is a one-line change and the apps never hard-code places. No capacities and no people's names are kept.
**Why:** it matches how people think ("I lost it near a male hostel, I think it was Winslow"), it keeps lists short, and it gives matching two honest signals (same zone, same entry in a list) without ever treating the place as proof.
**Rules built on it:** the detail is checked together with the zone (a hall must come from that zone's list); when a report's zone changes, the old detail is dropped, never carried into the new zone; a detail that the zone requires cannot be cleared.
**Matching (Stage 10):** same zone 6 points, plus 4 when both name the same list entry; a different place never rules a match out. Documented in [ARCHITECTURE.md](ARCHITECTURE.md).
**Alternatives rejected:** free text only (cannot be matched or filtered); a map with GPS (needs phone permissions and a map service, which adds cost and privacy questions, and does not help for "which class").
**Resolved (2026-11-24):** the owner confirmed that Emerald Hall and Topaz Hall are male halls and that "Nyberg" is the right spelling. Both halls were added to the male list and the temporary "Other halls" zone was removed. The Postman collection never used that zone, and it had existed for less than a day, so no report is expected to refer to it.

## D-034: The date a thing was lost or found
**Status:** Accepted (Stage 5)
**Decision:** `dateOccurred` is sent as `YYYY-MM-DD` and stored as midnight UTC. It must be a real calendar date, **not more than one day in the future**, and **not more than 365 days ago**. The time of day is a separate field with four bands plus "unknown".
**Why one day of slack:** the server clock is in UTC, but a phone in Nigeria is an hour ahead, so just after midnight local time a person's "today" is the server's "tomorrow". A strict "not in the future" rule would wrongly refuse honest reports. **Why 365 days:** a report older than a year is almost certainly a typing slip, and it keeps the matching window sensible.

## D-035: Only the reporter can edit or close a report until the audit log exists
**Status:** Accepted (Stage 5). *Narrows the API contract draft, which allowed administrators too.*
**Decision:** in Stage 5 only the **owner** may edit or close a report. An administrator gets `403`, like any non-owner. Administrator edit, close and status changes are built in Stage 12 together with the audit log.
**Why:** the security plan requires every administrator action to be recorded (S-21). Building the power before the record would create exactly the unaccountable staff action the plan is meant to prevent. Nothing the administrator does now is lost: they can already *see* every report, including the private fields and the reporter's contact details.
**Consequence:** until Stage 12 a bad or abusive report can only be handled by its owner or directly in the database ([SECURITY_PLAN.md](SECURITY_PLAN.md) risk 15).

## D-036: Who may see a report, and what Stage 5 leaves out on purpose
**Status:** Accepted (Stage 5)
**Decision:**
- **Public view** (every logged-in person, including recovery officers): no private details, no storage location, no reporter, no close reason, and the reporter's id is never sent (only `isMine`).
- **Owner view:** adds the private details, the storage location and the close information.
- **Administrator view:** the owner view plus the reporter's name, email, phone number and contact preference.
- A **`CLOSED`** report is `404` for everyone except its owner and administrators. A stranger who tries to edit or close someone else's closed report also gets `404`, not `403`, so a closed report cannot be confirmed to exist.
- The private fields use `select: false` and are fetched by a **second query** only when the viewer is allowed to see them, so a coding slip in the public path cannot leak them.
- Every response is built by a whitelist function (`toItemCard`, `toItemDetail`) that names each field.
**Left out on purpose:** photos (Stage 9, because a photo link has to be checked against our own Cloudinary account); browsing and searching everyone's reports (`GET /items`, Stage 6); matching (Stage 10); administrator edit and close (D-035).

## D-037: How browse and search work
**Status:** Accepted (Stage 6)
**Decision:**
- **Words, not phrases.** The text is split into words (at most 5, repeats removed). **Every word must match** somewhere, in any order and in any of the public fields, so "black headphones" finds a report that says "headphones" in the title and "black" in the description. Matching is partial (`head` finds "headphones") and ignores letter case.
- **Escaped, never a pattern.** Each word is escaped before it is used, so `.` `*` `(` and the rest are ordinary letters. That removes both "match everything" tricks and slow patterns (tested, including the classic `(a+)+$`).
- **Public fields only:** title, description, brand, location detail, and the *name* of the zone (so "residence" or "library" finds reports by place). The private details, the storage location, the close reason and the reporter are never searched, because a search that could read them would let a dishonest person guess a secret one word at a time.
- **Status:** the default list shows active reports; `RETURNED` only when asked for; `CLOSED` is refused with a clear `400` instead of silently ignored, and a second safety belt makes any non-browsable status match nothing. Your own closed reports are in `GET /items/mine`, not here.
- **Dates and sorting:** date filters are inclusive at both ends and may be any real date. Four sorts; the report id is the last tie-breaker so paging never repeats or skips a report even when two reports were made at the same moment.
- **Strict query:** unknown, repeated and operator-style parameters are refused.
**Why not MongoDB `$text`:** it does not match partial words (D-011). **Why not search the colour and category names:** they have their own filters, and the contract lists the searched fields.
**Cost:** a partial-word search cannot use an index. At campus scale that is fine; see [SECURITY_PLAN.md](SECURITY_PLAN.md) risk 16.

## D-038: Stage 7 in two checkpoints, with preview data behind the API files
**Status:** Accepted (Stage 7)
**Decision:** the mobile app is built in two steps so the riskiest part (phone, Expo Go and laptop talking to each other) is proved early. **7a:** the project, theme, navigation, Welcome, Login, Register, Home and Profile. **7b:** search, report details, the report forms (with the zone-then-detail place picker), my reports, profile editing. In both, the screens call small files in `src/api/`. Until Stage 8 those files return **preview data with exactly the shape of the real API replies**, and the app says so on screen ("Preview: ..."). Stage 8 replaces only the insides of those files with real calls, so the screens do not change.
**Guard against drift:** tests compare the preview data with the backend's own code (the report-card fields, the place names, the password rules), so the preview can never quietly disagree with the real server.
**Not built in the app yet:** claims, notifications and image upload screens. They arrive with Stages 11, 14 and 9, because they need those backend features.
**Checkpoint 7b (done):** the preview now includes a small in-memory copy of the server's report rules, so creating, editing and closing a report behave as they will with the real server, and reports you create stay on the phone until the app closes. The full campus place list is a generated copy of the backend's (`previewZones.js`), so you can see every real hall and church now; a test fails if it ever differs.

## D-039: Mobile toolchain
**Status:** Accepted (Stage 7)
**Decisions:**
- **JavaScript, React Navigation 7, Context API, `fetch`** as already decided (D-012). The Expo starter project includes an `AGENTS.md` that recommends Expo Router and development builds. Those conflict with this project's fixed stack (React Navigation, Expo Go only), so they were not followed, and the starter's `AGENTS.md`, `.claude` plugin settings and `LICENSE` were not kept.
- **Library versions come from the SDK's own list** (`node_modules/expo/bundledNativeModules.json`), because the cloud container cannot reach the Expo servers that `expo install` asks. They are installed with npm at exactly those versions.
- **Tests:** `jest-expo` with `@testing-library/react-native` 14. The test-only packages `react-dom` and `react-server-dom-webpack` are pinned to **19.3.0**, the same as React, because React Native requires its renderer and React to match.
- **Known advisory, accepted:** `npm audit` flags `react-server-dom-webpack@19.3.0` (critical, remote code execution in React Server Components *servers*) and `minimatch` (moderate, inside Expo's command-line tools). FINDIT runs no React Server Components server, the package is an unused test-time companion of `jest-expo` and is not in the app, and the patched 19.3.1 cannot be used because Expo SDK 58 pins React to 19.3.0. The suggested `minimatch` fix would downgrade Expo to version 52. To be revisited in Stage 16 and with each Expo patch release.

## D-040: The report form
**Status:** Accepted (Stage 7, checkpoint 7b)
**Decisions:**
- **One form, two uses.** Creating and editing share one form. When editing, the type (lost or found) cannot be changed, because the server never allows it.
- **Zone first, then detail** (D-033). The question changes with the type ("Where do you think you lost it?" or "Where did you find it?") and says that the place is only a hint. A list zone shows a pick-list that includes "Not sure which".
- **The date uses quick buttons and a typed date**, not a calendar pop-up. A calendar needs an extra native library that is not part of Expo Go, and most reports are about the last few days. Any date can still be typed (YYYY-MM-DD). "Today" means the date on the phone, which the server accepts (it allows one day of slack).
- **The form checks, the server decides.** The app repeats the server's rules for instant feedback and never blocks something the server would accept (a test compares them on a table of cases and on every place name). The server's own error messages are shown if it still refuses.
- **Private fields have their own white box** that says who can see them. They are never part of a card, a search, or the public report view.
- **Closing asks first.** Closing hides the report from everyone else, so the app asks "Close this report?" before doing it. The closing reason (optional on the server) is not asked for yet.

## D-041: How the app talks to the server
**Status:** Accepted (Stage 8)
**Decisions:**
- **One small client** (`mobile-app/src/api/client.js`) does every request (D-012: `fetch`, no Axios). It adds the login token, reads the server's standard reply, and turns every failure into an `ApiError` with a readable message: no connection or server off (`NETWORK`), no answer within 15 seconds (`TIMEOUT`), the server's own refusal (its status, code, message and the fields it names), a reply that is not FINDIT's (`BAD_RESPONSE`), and a "wait this long" (`429`) with the time worked out. Every screen therefore handles failure the same way, and the loading, empty and error states already built in 7a and 7b show real failures.
- **The login token** is kept in the phone's secure storage (`expo-secure-store`, which uses Android's protected storage) and in memory, nowhere else. It is sent only to the server, only as an `Authorization: Bearer` header, never in an address, and never logged. Requests that do not need a login (sign-in, sign-up, the lists of options, the health check) do not send it.
- **An expired login signs the person out.** If the server answers `401 UNAUTHENTICATED` to a request that carried a token (it expired, or the account was suspended), the app forgets the token and returns to Welcome. A wrong password at login is a different answer (`INVALID_CREDENTIALS`) and does not trigger this.
- **Opening the app** reads the saved token and asks the server who it belongs to. If the token is no longer valid it is forgotten. If the server cannot be reached the app shows Welcome (it never sits on a loading screen) but **keeps** the saved login, so the next start can restore it.
- **No server-side logout:** logging out only makes the app forget its copy (tokens cannot be revoked early; accepted limitation, [SECURITY_PLAN.md](SECURITY_PLAN.md) risk 1).
- **The server's facts are never copied into the app.** The places, categories and colours come from `GET /meta/options`. The preview code of Stage 7 was moved to `mobile-app/tests/fakes/` and became a pretend server, so the tests run the app's real client and screens against realistic server behaviour; a live test checks that the pretend replies have exactly the same shapes as the real server's.
- **Profile:** the Edit profile screen sends only what changed (an emptied phone number as `null`), and Change password asks for the current password. The phone number and contact preference are described on screen as visible to administrators only.

## D-042: Where the app finds the server
**Status:** Accepted (Stage 8)
**Decision:** the server address comes from, in this order: (1) `EXPO_PUBLIC_API_URL` in `mobile-app/.env.local` if set; (2) the address of the computer that serves the app to Expo Go (your laptop), with port 4000, where the backend listens; (3) `localhost`. The second rule means that in the normal set-up (backend and Expo on the same laptop) there is nothing to configure. It does **not** work in `--tunnel` mode (the tunnel's address cannot reach port 4000), so the Profile screen says so and the setup guide explains `EXPO_PUBLIC_API_URL`. The Profile screen also shows the address in use and has a **Check connection** button that calls `GET /health`, so a person can see in one tap whether the phone can reach the server.
**Why:** the owner's laptop is on changing networks, and every earlier problem was "the phone cannot reach the laptop". Making that visible and testable on the phone itself saves a lot of guessing.

## D-043: An optional web preview of the mobile app
**Status:** Accepted (2026-12-01, at the owner's request while the phone was unavailable)
**Decision:** `react-native-web` and `@expo/metro-runtime` were added (SDK-matched, through `npx expo install`), so `npx expo start` can also show the app in the laptop's browser at `http://localhost:8081`. **No app code was changed for it.** It is a **preview for looking at the screens, never a check of the phone app**: the phone (Expo Go) remains the only target, and nothing becomes phone-verified because it worked in a browser. To log in through it, the owner adds `http://localhost:8081` to `CORS_ORIGINS` in `backend/.env` (the server's existing allow-list for websites, S-16; `*` stays forbidden).
**Accepted differences, documented and not fixed:** `Alert.alert` does nothing on the web, so Close report and the Change password confirmation do not work there; `expo-secure-store` does not exist in a browser, so the login is forgotten on reload; the CORS line above is needed. Fixing these would add web-only code to a phone app, which is not the goal.
**Note:** `react-dom` (which the web needs) stays where it was, a development dependency pinned to React's version (D-039). `npm ci` installs it, so the preview works; it would only matter for a production web build, which FINDIT does not make.

## D-044: Every statement in the code has a plain-English comment
**Status:** Accepted (2026-12-03, at the owner's request)
**Decision:** every JavaScript and JSX file in `backend/` (source, scripts, tests) and `mobile-app/` (`App.js`, `index.js`, `src/`, `tests/`, including the pretend server and the live test) has a short comment above each statement saying what it does. Tests have one comment per import, per setup block and per test, plus the key steps. New code is written the same way, and existing comments are kept. JSON, Markdown, lock files, images and every `.env` file are not touched.
**Why:** the owner is the only developer and is still learning, and needs to be able to read and explain every line in the project (including at the final presentation).
**How it was done safely:** the comments were added by a throwaway script (not part of the repository) that only inserts new comment lines and never edits an existing line. Every changed file was then checked by parsing it before and after, removing the comments, and comparing the two syntax trees: they were identical in all 165 files, so no behaviour can have changed. The test suites were re-run: 425 of 425 backend tests (`npm run test:db`, real MongoDB) and 387 of 387 mobile tests, and the Android and web bundles still build.
**Rules that came out of it:** (1) a comment in `mobile-app/src` must never contain `icon:`, `icon=` or `<Ionicons`, because a test (`labels.test.js`) scans the source lines for those patterns; (2) a comment must not be placed between an `// eslint-disable-next-line` line and the line it covers; (3) a comment inside JSX is written as `{/* ... */}` and is not placed inside `<Text>` children, where extra whitespace would change what the screen shows.
**Counts:** 165 files and 4,858 comment lines in total (backend source and scripts 47 files / 1,207 lines; backend tests 29 / 717; mobile app code 54 / 1,798; mobile tests 35 / 1,136). The commit message of `2dba4e1` says "987" lines for the backend tests; the true figure is 717 (the message was not rewritten, because history is not rewritten).
**Limit:** the comments were written without running the app on a phone; a comment can be wrong even though the code is right. If the owner finds one that is unclear or wrong, tell the assistant and it will be fixed (a comment can never break the app).
**Follow-up, 2026-12-05:** a scan (a throwaway script that lists every statement with no comment directly above it) found 106 gaps in older code, plus the pretend servers and test helpers. They were filled the same way and proved the same way (identical syntax trees in all 51 files changed; see [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md)). Where a one-line handler held two statements, it was written over several lines so each statement can have its comment.

## D-045: A smaller prototype for the presentation
**Status:** Accepted in outline by the owner's messages on 2026-12-03 (they asked for the admin dashboard to be included, and asked to keep the design realistic, not heavy). The stage table is unchanged; each stage still says what is done only when it has been tested.
**The demo that has to work:** on the owner's phone, sign in, take a photo of an item and report it as lost or found. On a friend's phone, sign in, type what they are looking for and see the matching reports with their photos, and open one.
**Needed for that demo:** (1) the phone check of Stages 7b and 8, which is still pending; (2) Stage 9 (photos: the app picks or takes a picture, the backend sends it to Cloudinary, cards and details show it), which needs a free Cloudinary account that only the owner can create; (3) a way for two phones to reach the server (decide the demo network plan, see section 5 of IMPLEMENTATION_STATUS.md); (4) a few realistic example reports so the search shows results straight away; (5) a short two-phone rehearsal, which replaces most of Stage 17.
**Optional extras, only if time is left:** Stage 10 (matching), kept simple (suggest reports with the same category, colour and place); a small version of Stage 11 (claims) behind the "Is this yours?" button, which today only says it arrives in a later update.
**Admin dashboard (the owner asked for it to be included):** build only the small version: sign in, list reports, close one, list users and suspend one, and an overview with a few counts. No audit log; the administrator's changes are simply made.
**After the presentation (learning and CV):** Stage 15 (analytics beyond the overview counts), Stage 13 (recovery workflow), Stage 14 (notifications), the full Stage 16 security review and the full Stage 17 test pass.
**Keep it realistic:** the owner does not want a heavy design. New work is built the simple way (for example: one photo upload route, matching by the same category, colour and place, claims as one message with proof), and existing working code is not rewritten for taste.
**Why:** the owner is the only developer and the presentation needs something that works in front of people, not the whole design. Remote push notifications do not work in Expo Go on Android from SDK 53 onward (Expo's own push FAQ), and the project rules forbid development builds, so Stage 14 could only ever be an in-app list.
**What stays true:** everything deferred stays in the design documents as planned; none of it is described as built. The security controls that already exist stay.

## D-046: Photos (Stage 9)
**Status:** Accepted (2026-12-03). Built and tested with a pretend Cloudinary; the real upload is still to be tried on the owner's laptop.
**Decision:** (1) **Two steps**, as designed: the app uploads a photo to `POST /uploads/images`, the backend returns its address and id, and the app attaches up to three of them to the report in `images`. A photo is uploaded as soon as it is picked, so the form only keeps small `{ url, publicId }` records. (2) **No Cloudinary SDK.** The backend sends one signed `POST` to Cloudinary's upload address with Node's built-in `fetch`; the signature is a SHA-1 of the folder, the time and the secret. Fewer packages to audit, about 25 lines of code, and the tests can check exactly what was sent. (3) **Only addresses from our own Cloudinary account are accepted** when a report is saved (the address must start with our cloud's address, the id must be in the `findit/items` folder and match the address), so nobody can attach a picture from somewhere else. (4) **The file's first bytes decide the type** (JPEG, PNG or WebP), not its name or the type the phone claims; 5 MB at most; the file is held in memory and never written to the server's disk. (5) **List cards show a small copy** (480 pixels wide) made by Cloudinary from the address, and the details screen a larger one (900), so lists load fast on a phone. (6) **Photos are optional.** Without the three `CLOUDINARY_` settings the server still runs; uploads answer `503` and any attached photo is refused. (7) `multer` (version 2) reads the uploaded file; `expo-image-picker` (the SDK 58 version, which works in Expo Go) opens the camera and the gallery, with the photo quality set to 0.6 to keep uploads small.
**Not done on purpose:** profile pictures; deleting a photo from Cloudinary when it is removed from a report (it just stays there: accepted limitation); image editing, cropping or several sizes stored by us.
**Why simple:** the owner needs a demonstration that works and an explanation they can give for every part.

## D-047: The admin dashboard (small version)
**Status:** Accepted (2026-12-03). The backend and the dashboard are built and tested in the container, including a run of the dashboard in a real browser against the real backend. **Not yet opened on the owner's laptop.**
**Decision:** (1) Five administrator endpoints from [API_CONTRACT.md](API_CONTRACT.md) section 11, all behind `authenticate` and `authorize('admin')` (the role is read from the database on every request): `GET /admin/overview`, `GET /admin/items`, `PATCH /admin/items/:id/status`, `GET /admin/users`, `PATCH /admin/users/:id`. (2) **No audit log** (D-045), so none of the contract's audit records exist, and claims and recovery numbers are left out of the overview because those stages are not built; it adds a count per status for a chart. (3) An administrator can **close** a report (with a note) or **reopen** a closed one, using the existing status table in `statusRules.js` with the actor `admin`; closing or reopening a report that the table does not allow is `409`. (4) An administrator can **suspend or reactivate** another account, or change its role. They **cannot change their own account**. (5) The report list reuses the public search's escaping and searches only public fields, but may show every status, closed included.
**The "last administrator" rule:** the contract says the last active administrator can never be demoted or suspended. That follows from rule (4): only an active administrator can act (`authenticate` refuses suspended accounts) and they cannot touch themselves, so at least that person remains. No separate check was written because it could never run. **Accepted limitation:** two administrators suspending each other at exactly the same instant could leave none; the repair is to run `npm run seed:admin` with a different `SEED_ADMIN_EMAIL` ([SETUP_GUIDE.md](SETUP_GUIDE.md) Part 4.4).
**The dashboard** (`admin-dashboard/`: React, Vite, plain CSS, Chart.js, as the fixed stack says) has three screens: **Overview** (four numbers, two charts, the newest reports), **Reports** (search, filters, details with the private parts, close with a reason, reopen) and **Users** (search, filters, suspend, reactivate). Only administrator accounts can sign in. The login token is kept in `sessionStorage`, so it is forgotten when the tab closes; the server is asked on every request, so the screen only hides buttons and the **backend enforces everything**. **Differences from [ARCHITECTURE.md](ARCHITECTURE.md) section 6, accepted:** no React Router (three screens are switched with one piece of state, so there is one less library to explain), no Claims, Recovery, Analytics or Settings screens, and no separate Lost and Found pages (the Reports screen has a Type filter). The role is shown but not editable in the dashboard (the API can change it).
**Why simple:** the owner needs a dashboard that shows the numbers, lets an administrator remove a bad report and block a bad account, and can be explained line by line. Anything bigger (editing reports, an audit trail, analytics) is left for after the presentation.

## D-048: Demo data and a demo-day checklist

**Status:** Accepted, 2026-12-04.
**Decision:** a command, `npm run seed:demo` (in `backend`), adds two clearly fake accounts (`demo.one@demo.findit.test` and `demo.two@demo.findit.test`) and ten example reports (five lost, five found, spread over the last two weeks) so the owner has something to show on demonstration day. It prints a **random password once**, never a fixed one in the code. Running it again adds nothing new. `npm run seed:demo -- --remove` deletes exactly those two accounts, their reports and the claims made by them or on their reports (see D-051), and nothing else. It refuses to run when `NODE_ENV=production`. The reports are created through the model, so they follow the same rules as real ones. Alongside it, [SETUP_GUIDE.md](SETUP_GUIDE.md) Part 12 is a one-page checklist from `git pull` to the five-minute demonstration, with what to say about what is not built.
**Why:** an empty app is a poor demonstration, and typing ten reports by hand on a phone the day before is stress that a command removes. The phone-to-laptop network is the likeliest thing to fail on the day, so the checklist puts the ten-second Chrome address check before everything else.
**Rejected:** a fixed demo password in the code (anyone could read it and log in); putting the examples in `POST /items` test fixtures only (they would never reach the real database); a seed that runs on its own when the server starts (it must be a deliberate action).
**Honesty note:** claims, matching and notifications are **not built**; the checklist says so, and the app says so on a found report. The demonstration must not present them as working.

## D-049: A one-line-per-request log in development

**Status:** Accepted, 2026-12-05.
**Decision:** when `NODE_ENV` is `development` (the default on the owner's laptop) the backend prints one line per request: the method, the path **without** the part after `?`, the status number and the time, or `CONNECTION DROPPED before a reply` when the phone gave up. It never prints headers, bodies, tokens, passwords, search words or the sender's address. It is off in `test` and `production`.
**Why:** the phone showed "Could not reach the server" on a photo upload while login and search worked, and the server window printed nothing, so there was no way to tell whether the request arrived, was refused or never came. Without a request log every phone problem is a guess.
**Rejected:** adding a logging library (a new dependency to learn for six lines of code); logging to a file (the owner reads the window); logging request bodies (private data).

## D-050: Photos are attached with Expo's `File`, not a `{ uri, name, type }` object

**Status:** Accepted, 2026-12-05.
**Decision:** on a phone, `uploadApi.js` attaches the picked photo as `new File(asset.uri)` from `expo-file-system` (added as a dependency, version matched to SDK 58; it is already built into Expo Go, so no development build is needed). The web preview still uses a Blob.
**Why:** on the owner's phone every photo upload failed with "Could not reach the server" while login and search worked, and the backend's new request log (D-049) showed that no upload request ever arrived. Reading Expo's own source (`node_modules/expo/src/winter`) showed why: in SDK 58 the app's global `fetch` is replaced by `expo/fetch`, which only sends form parts that are text, a Blob, or a file with `bytes()`; the old React Native shortcut `{ uri, name, type }` makes it throw `Unsupported FormDataPart implementation` before anything is sent, and the app's error handling turned that into the "could not reach the server" message. The automated tests had not caught it because the test environment's `FormData` turns such an object into text. The pretend server now records every form part as it was added and refuses what Expo refuses, so this mistake fails a test.
**Rejected:** setting `EXPO_PUBLIC_USE_RN_FETCH=1` (a documented switch back to React Native's fetch: it would need a settings file on the owner's laptop and changes every request in the app, so it is kept only as a fallback if the File approach fails on the phone); reading the file with `fetch(uri).blob()` (not known to work for phone files in `expo/fetch`).
**Not yet verified:** a real photo upload from a phone. **Needs your phone** after `git pull`, `npm ci` in `mobile-app`, and `npx expo start --clear`.

## D-051: Claims are built in a small version first

**Status:** Accepted, 2026-12-05.
**Decision:** a found report can be claimed by a normal user (`POST /claims`), who gives an explanation and private proof. The claim starts `PENDING` and the report moves to `UNDER_VERIFICATION`. The claimant sees their claims (`GET /claims/mine`, `GET /claims/:id`) and can withdraw a waiting one (`PATCH /claims/:id/withdraw`). An administrator sees the queue (`GET /admin/claims`), opens one claim next to the found report's private details and the finder's contact (`GET /admin/claims/:id`), and decides it (`PATCH /admin/claims/:id/review` with `APPROVE` or `REJECT`; a rejection needs a note, an approval may carry one such as where to collect the item). Approving moves the report to `APPROVED_FOR_RETURN` and rejects every other waiting claim on it; rejecting or withdrawing reopens the report when nobody else is waiting. At most 10 claims per person per day. Administrators and recovery officers cannot claim. The decision names, reply shapes and rules follow [API_CONTRACT.md](API_CONTRACT.md) sections 9 and 11.
**Why:** without claiming the system could only record and search reports, so "Reclaim" in "Find. Report. Reclaim." did not exist. The full design (a review step, requests for more information, a linked lost report, notifications, an audit trail, handover tracking) is too large for the time available, so only the part that makes the loop work end to end is built.
**Left out for now, on purpose:** `START_REVIEW` and `REQUEST_INFO` (so an approval is allowed straight from `PENDING`; the statuses `UNDER_REVIEW` and `NEEDS_MORE_INFORMATION` exist in the database but nothing sets them), `POST /claims/:id/respond`, `relatedLostItemId`, the evidence-overlap hint, notifications (D-045 also left out the audit log, so there is no `CLAIM_REVIEWED` or `EVIDENCE_VIEWED` record), recovery records. The claimant checks **My claims** instead of being notified, and the administrator's note carries the collection instructions.
**Privacy rules, tested:** the proof is loaded only for the claimant who wrote it and for administrators (`select: false`); lists never carry the explanation or the proof; someone else's claim is a 404; the finder never sees a claim on their report; staff accounts are refused on the claimant routes and again inside the claim service.
**Rejected:** a database-level unique index for "one waiting claim per person per report" (the rule is checked in the service, as the schema document allows; two requests in the same instant could in theory both pass the check); letting the finder approve claims (the finder may be a friend of the claimant, and the contract says administrators decide).
**Built on top of it:** the phone app (a claim form, **My claims**, a **This is mine** button on other people's found reports, a **My claims** button on Profile) and the dashboard's **Claims** page and **Claims waiting** card. The phone's form rules are the same as the server's and a test compares them. A demo-data clean-up rule follows from this decision: `npm run seed:demo -- --remove` (D-048) also deletes claims made by a demo account or on a demo report, and puts a real report back to open when the only claim it was waiting on was deleted (found by testing the clean-up with claims in the database, fixed and tested).
**Not yet verified:** the app and dashboard screens on the owner's phone and laptop. See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).


## D-052: Six study manuals are generated from the real code, not typed by hand

**Status:** Accepted, 2026-12-05.
**Decision:** the project is divided into six areas (server platform; accounts and security; reports, search and photos on the server; reports on the phone; claims and administration; front-end foundations), one per group member, and each member gets a PDF study manual in `PROJECT_DOCUMENTATION_PDFS/`. The PDFs are produced by a small program in `documentation/manuals-generator/` that reads the real source files (Babel syntax trees plus the plain-English comments from D-044) and combines them with hand-written teaching text for each area. The division lives in one file, `ownership.py`; the build stops if a manual's list of files differs from what that file assigns to its member, and a check confirmed that the six areas together cover all 153 files, each once.
**Why:** the other group members do not write code (CLAUDE.md), yet each has to explain a real part of it to the lecturer. A manual that quotes the real lines, with real line numbers, cannot drift from the code, and a generator can be run again after a change. Writing about 900 pages by hand would have invented line numbers and gone stale.
**Rejected:** one long shared document (nobody owns a part of it); manuals that explain features not built yet (the project rule is that only built features are described as done); a Word or slide format (a PDF looks the same on every machine).
**Cost and limits:** the generator needs Python with ReportLab and Node (it borrows the parser from `mobile-app/node_modules`). It lives in `documentation/`, so no app, server or dashboard code depends on it. Explanations are partly generated: each manual's "How to read this manual" page says that the notes are built from the real structure of the code, and [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) lists the limits. The manuals describe the code as it stood on 2026-12-05 (source commit `0e407f1`); after a source change, run `python3 build_manuals.py` again.


## D-053: No AI co-author lines in commit messages; the branch is `main`; the rules file lives in `.claude/`

**Status:** Accepted, 2026-12-05 (the owner's request).
**Decision:**
1. The 54 commits whose messages ended with a `Co-Authored-By: Claude` line and a `Claude-Session` link had those two lines removed. **Only messages changed.** For all 56 commits the files, author, committer and dates are the same as before; a script compared every old and new commit and found no difference apart from the two removed lines, and the old and new latest commits have the same file tree. Every commit has a new id, so the ids quoted in the documents were replaced using the old-to-new list. New commits carry no such lines.
2. The only branch, `claude/beautiful-clarke-jsqjs1`, was renamed `main`.
3. `CLAUDE.md` moved to `.claude/CLAUDE.md`. Claude Code's documentation lists `./CLAUDE.md` and `./.claude/CLAUDE.md` as the two places it reads project instructions from. `.claude/settings.local.json` is now ignored by Git.
**Why:** the owner did not want the assistant's name on the front page of the repository, in the contributors list and in every commit.
**What this does not do:**
- The repository is **public**. GitHub may keep the old commits reachable by their ids for a while, and anyone who cloned or forked it before 2026-12-05 still has them.
- Nine commit messages still say "Claude Code" in their plain text, where they describe who ran a check. They were left as they were.
- The documents still say the project was built with an AI coding assistant, because that is true and the course may ask for it. This decision tidies the repository; it is not a statement that no assistant was used.
**Rejected:** keeping a backup branch of the old history on GitHub (it would keep the removed lines public). The backup is a local file outside the repository.
**Verified:** a new cloud session loaded `.claude/CLAUDE.md` automatically (2026-12-05). **Not yet tried:** a Claude Code session in VS Code on the owner's laptop. If a session does not know the project rules, move the file back to the top folder.

---

## How to add a decision

Add the next number, a status, the decision, the reason and any alternative rejected. Never delete an old decision; mark it `Superseded by D-0xx`.
