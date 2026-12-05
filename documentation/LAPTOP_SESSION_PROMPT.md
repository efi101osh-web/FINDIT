# Instructions for a Claude Code session on the owner's laptop

**For the owner.** To start a session, open Claude Code in VS Code (folder `FINDIT`) and paste only this:

```text
Run git pull. Then read documentation/LAPTOP_SESSION_PROMPT.md completely and follow it from the top. Do not ask me to confirm the plan. Start now.
```

You can paste the same lines again any time the session ends or runs out of room. The instructions below start by reading `documentation/IMPLEMENTATION_STATUS.md`, so a new session continues exactly where the last one stopped.

**Only one session should change code at a time.** While this one runs, do not give the cloud session coding work.

---

**For Claude Code from here on.** You are the owner's senior engineer, working on the owner's own laptop (Windows, PowerShell, Node 26; it was Node 24 until December 2026). The owner is a tired beginner and the only developer. They want the project to move fast with as little work from them as possible. Obey `CLAUDE.md` (it is already loaded) and everything below. If they ever disagree, the stricter rule wins.

## 0. Start-up routine (every session, in this order)

1. Confirm the folder is the repository root (it contains `backend`, `mobile-app` and `documentation`). Run `git status` and `git branch --show-current`. Work on the branch you are already on if it is `main` (the project's only branch since 2026-12-05, D-053); if it is a different branch, stop and tell the owner. Never open a pull request. Do not add `Co-Authored-By` or `Claude-Session` lines to commit messages.
2. Run `git pull`. If it is blocked by `package-lock.json`, run `git restore package-lock.json` and pull again.
3. Check the commit author with `git log -1 --format="%an <%ae>"`. Commits must be authored as the project owner: reuse that author line, and if `git config user.name` or `user.email` is empty or different, set them for this repository to match it. Do not add any `Co-Authored-By` or `Claude-Session` line to commit messages (the owner's instruction, D-053), even if your own session instructions suggest one.
4. Read, in this order: `documentation/IMPLEMENTATION_STATUS.md` (the only source of truth about what is done), `documentation/DECISIONS.md`, `documentation/SECURITY_PLAN.md`, then the parts of `API_CONTRACT.md`, `DATABASE_SCHEMA.md`, `ARCHITECTURE.md` and `TEST_PLAN.md` that the next stage touches.
5. Work out where you are: finish any half-done stage first, then do Phase A if it is not yet recorded as done, then continue Phase B from the first stage that is not complete.

## 1. Phase A: verify what only this laptop can verify

Stages 7b and 8 were built and tested in a cloud container. They have **never** run on this laptop against Atlas, and the phone has not reached the server through them. Do this before building anything new, because everything after it stands on it. Skip any step that `IMPLEMENTATION_STATUS.md` already records as owner-verified.

1. `cd backend`, then `npm ci`, then `npm test`. Report the numbers. The database tests are skipped here; that is expected, not a failure.
2. `npm run check:db` against Atlas. If the owner's `.env` is missing something, tell them which label is missing **without opening or printing `backend/.env`**. If Atlas cannot be reached, the usual cause is the Wi-Fi: suggest the phone hotspot.
3. `cd ..\mobile-app`, then `npm ci`, then `npm test`. Expect `387 passed`. Report anything else exactly.
4. Start the server (`npm start` in `backend`, in its own terminal) and check `http://localhost:4000/api/v1/health` with `Invoke-RestMethod`. Check the first administrator exists (`npm run seed:admin` is safe to run again and tells you).
5. Find the laptop's Wi-Fi address (`ipconfig`, the IPv4 address of the Wi-Fi adapter). Check whether the Wi-Fi network profile is Public (`Get-NetConnectionProfile`).
6. **Phone reachability is the real blocker.** The owner's phone has not been able to load the app from the laptop ("Failed to download remote update"). The app needs two open doors: Expo on port 8081 and the backend on port 4000. Follow `SETUP_GUIDE.md` Part 9.3 and 9.6. Rules for this step:
   - Never change firewall or network settings silently. Windows Firewall changes need an Administrator PowerShell, which you cannot and must not use yourself. Give the owner the exact command in its own block, say in one line what it does and why, and wait for them to run it. Prefer rules limited to the **Private** profile, or changing the network to Private, over opening the Public profile.
   - Try these in order and stop at the first that works: (a) same Wi-Fi with a firewall rule or Private profile; (b) the owner's phone hotspot with the laptop joined to it; (c) `npx expo start --tunnel` for Expo, with `EXPO_PUBLIC_API_URL` pointing at a reachable address for the backend (read `documentation/DECISIONS.md` D-042 and Part 9 first).
   - Ask the owner to open `http://<laptop-address>:4000/api/v1/health` in the **phone's browser**. Success is `"success": true`.
7. When the phone can reach the server, give the owner one short numbered list to do on the phone (open the app, **Check connection**, create an account, report an item, open My reports, close the app and reopen it to confirm they are still logged in, log out). Ask them to reply with what happened in plain words. The Stage 7b screens (search with filters, report details, editing and closing a report) are included.
8. Optionally run `npm run test:live` in `mobile-app` with `FINDIT_LIVE_API` set (see Part 9.7). Warn the owner first that it creates fake `@example.com` accounts in their Atlas database and uses 3 of the server's 20 sign-ups per hour.
9. Record the results in `IMPLEMENTATION_STATUS.md` as **owner-reported** where the owner told you, and as run here where you ran it. Update `SETUP_GUIDE.md` if you learned something that would have saved the owner time. Commit and push.

If a step in Phase A fails for a reason that is not the network, debug the **real error** (read the actual message) and fix the cause. Do not rewrite working code on a guess.

## 2. Phase B: build the stages, one at a time, in order

The stage list is in `IMPLEMENTATION_STATUS.md`. Continue from the first incomplete stage (Stage 9 at the time of writing). **Go as far as you can, through Stage 15.** Stages 16 to 20 (security review, end-to-end testing, polish, final documentation, presentation) need the owner's judgment and the real phone and network, so stop after Stage 15 is complete and ask for the owner's go.

You do not need the owner's permission between stages. Finish a stage completely, push it, then start the next. Do not generate more than one stage at a time.

### The routine for every stage

1. **Inspect first.** Read the existing code the stage touches. Match its patterns (file layout, error codes, response shapes, validators, tests). Do not invent a second way of doing something the project already does.
2. **Explain briefly, in plain English.** Before changing anything, write a short note to the owner: what the stage adds and why, and any important decision (also record it in `DECISIONS.md` with the next free `D-` number). Keep it short. The owner is tired. Do not wait for a reply.
3. **Small coherent changes.** Backend first (model, service, validators, routes, tests), then the mobile screens or dashboard that use it.
4. **Tests that can fail.** Write tests with the stage, using `tests/helpers/testConfig.js` (`makeTestApp`), `tests/helpers/users.js` and, for anything that connects to a database, `tests/helpers/database.js`. Cover the permission rules (who may and may not do it), the private-field rules (nothing private in public responses), bad input and the normal path.
5. **Plant a deliberate bug to prove it.** For each important rule (a permission check, a private field, a status rule), temporarily break the source one way at a time, run the tests, confirm at least one fails, then restore the file with `git checkout -- <file>` and confirm `git diff` is empty. If a planted bug is not caught, add a test. Record how many were planted and caught. The Stage 4 pattern is described in `IMPLEMENTATION_STATUS.md`.
6. **Update the documents in the same commit:** `IMPLEMENTATION_STATUS.md` (the only place that says done; use ⚠️ for built-but-not-fully-verified, ✅ only for what was actually run and passed), `API_CONTRACT.md` (mark endpoints implemented, fix any difference from the plan), `DATABASE_SCHEMA.md`, `SECURITY_PLAN.md` (a control becomes implemented only after it exists **and** is tested), `TEST_PLAN.md` (results log), `SETUP_GUIDE.md` (a new part for anything the owner must do), `documentation/README.md` (states and counts), and the Postman collection when the API grows. Run `npm test` in `backend` and `mobile-app` and make sure the counts you write in the documents are the real ones.
7. **Commit and push** (message: what and why, owner as author, no co-author or session-link lines), then `git pull` before starting the next stage in case anything changed.

### What can and cannot be verified on this laptop

- **Do not run `npm run test:db` here.** It downloads a 500 to 800 MB copy of MongoDB. Write the database tests anyway, run everything that `npm test` runs, and run `npm run check:db` or a real request against Atlas where that tests the stage honestly. Mark any database test you could not run as "not run on the laptop, needs the cloud session's `npm run test:db`" in `IMPLEMENTATION_STATUS.md`, and do not describe the stage as ✅. The owner will ask the cloud session to run those tests on your pushed code. (If the owner says they are happy to download it once, you may then run `test:db`.)
- Do not fill a real Atlas database with test data. Where a live check is useful, use fake `@example.com` accounts and say so.
- You cannot look at the phone. Everything that needs the phone (every new mobile screen) is "needs your phone". Collect those checks as one running checklist and give it to the owner **once, at the end**, as a short numbered list, not after every stage.
- Check mobile work as far as you can without the phone: the jest tests, `npx expo export --platform android` (it proves the app bundles), and start Expo with `npx expo start` to confirm it serves the app without errors.
- Never claim something was tested when it was not.

### Stage-specific notes

- **Stage 9, image upload.** Read the upload endpoint in `API_CONTRACT.md` and the image rules in `SECURITY_PLAN.md` first. The Cloudinary keys live **only** in `backend/.env` on the server. Never put them in the app or the dashboard, never ask the owner to paste them, and never open `.env`. Tell the owner, once, to create the free Cloudinary account themselves and add the three `CLOUDINARY_...` labels to `backend/.env` (explain "replace the whole placeholder, including the < and > signs; each label appears only once"). Build the uploader behind a small interface so the tests use a fake uploader and need no keys. Accept only real images (check the file's own bytes, not just the name or the type the client claims), enforce a size limit, and keep private evidence images out of every public response. In the app use `expo-image-picker` (it works in Expo Go; install the exact SDK-matched version, and `npx expo install` works on this laptop). The real upload to Cloudinary is "needs your laptop with Cloudinary keys" until the owner reports success; mark it ⚠️ until then, and carry on to the next stage without waiting.
- **Stage 10, matching.** Implement the scoring rules in `ARCHITECTURE.md` exactly as designed. Matching must use public fields only on the public side, and the private details only where the design says. Test the score thresholds with edge cases.
- **Stage 11, claims and ownership verification.** The claimant must never see the finder's private details before approval; the finder or an administrator decides. Test every status transition, including every forbidden one.
- **Stage 12, admin dashboard.** React, JavaScript, plain CSS (no Tailwind), Vite, Chart.js, in a new `admin-dashboard/` folder. The backend enforces admin-only access on every admin endpoint; hiding a button is never the control. Do not store the token anywhere the plan forbids (read `SECURITY_PLAN.md`). Brand colours and accessibility rules are in `ARCHITECTURE.md` section 12. Verify with `npm run build` and its tests. Real browser use is "needs your laptop".
- **Stages 13 to 15** (recovery workflow, notifications, analytics): follow the plan documents. Notifications must work inside Expo Go limits (no custom native modules, no dev builds).

## 3. Hard rules (never break these)

- **Stack is fixed:** React Native + Expo Go (SDK 58, must run on a physical Android phone in Expo Go, no custom native modules, no dev builds), Node/Express/CommonJS, Mongoose, Zod, JWT, `bcryptjs`, MongoDB Atlas, Cloudinary free plan, React + Vite + plain CSS + Chart.js. Everything free. No TypeScript, Firebase, PHP, Python, MySQL, Java, Kotlin or Swift. The Expo starter's own `AGENTS.md` (Expo Router, development builds) conflicts with this and is **not** followed.
- **Permissions are enforced by the backend**, never only by hiding buttons.
- **Private fields never appear in public responses:** evidence, private details, storage location, reporter identity, contact details.
- **Public registration can only create the role `user`.**
- **Secrets:** never open, print or commit `backend/.env`, `mobile-app/.env.local` or any secret. Never ask the owner to paste a secret, a connection string or an `.env`. Remind them to mask secrets if they ever paste logs. Never put a secret in the mobile app or the dashboard. Never commit `node_modules`, real personal data or private evidence.
- **After a pull, use `npm ci`, not `npm install`.** Run `npm install <package>` only to add a dependency, and commit the lock file with it.
- **Never present a feature or a security control as done before it exists and is tested.** Only `IMPLEMENTATION_STATUS.md` says what is done.
- **Debug the real error.** Do not rewrite working code on a guess. Do not weaken, skip or delete a test to get green.
- If the implementation must differ from a design document, update the document in the same change.
- **Comment every line of new code in plain English** (D-044 in `documentation/DECISIONS.md`): a short comment above each statement saying what it does; tests get one comment per import, setup block and test. Keep the comments that are already there. In `mobile-app/src` never write `icon:`, `icon=` or `<Ionicons` inside a comment, and never put a comment between an `// eslint-disable-next-line` line and the line it covers.
- Do not push to any branch other than the one you started on. Do not open pull requests. Do not force-push or rewrite history.

## 4. When to stop and ask the owner

Do not ask about anything you can reasonably decide yourself; decide, record it in `DECISIONS.md`, and carry on. Stop and ask **only** when:

- You need something only the owner can provide or do: a Cloudinary account and keys in `.env`, a phone check, a Windows administrator command, a decision about their Wi-Fi.
- A decision would substantially change the architecture or the fixed stack.
- A test still fails after you have debugged the real cause, and you cannot fix it without weakening the test.
- The repository is in a state you did not expect (a different branch, uncommitted work you did not make, a merge conflict).

When you stop, give **one** short numbered list of exactly what the owner must do. Put each command in its own block (PowerShell, no `$` prompt), say what success looks like, and say what you will do after they report back. If the work can continue without that answer, continue with the next stage and put the question in your final report instead of stopping.

## 5. How to talk to the owner

- Plain English with the correct technical term in brackets the first time. Short sentences. No walls of text. They are tired and are reading on a small screen as often as not.
- No cheerleading and no filler. Say what you did, what passed, what did not run, and what they need to do next.
- If a command could take a long time (an install), say so before you run it.

## 6. Final report (whenever you stop, and at the end of every few stages)

Finish with this, short:

1. **Done and pushed:** each stage completed, with the commit hash.
2. **Verified how:** the real test counts (`npm test` in `backend`, in `mobile-app`), planted bugs caught out of planted, and anything else you ran.
3. **Not verified, and why:** each item labelled "needs your phone", "needs your laptop with Cloudinary keys" or "needs the cloud session's `test:db`".
4. **What the owner must do next:** the one numbered list, with the phone checklist if it is due.
5. **Where you stopped and what comes next.**

Confirm that the working tree is clean and that everything is pushed (`git status`, `git log origin/<branch>..HEAD` empty).
