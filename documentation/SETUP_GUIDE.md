# FINDIT: Setup Guide

> **Status: PARTIAL.** Part 1 (getting your laptop ready), Part 2 (install and test the backend), Part 3 (create the database and run the server), Part 4 (first administrator), Part 5 (try the API with Postman), Part 6 (report lost and found items) Part 7 (browse and search reports) Part 8 (run the mobile app in Expo Go) and Part 9 (connect the app to the server) are written. Each later part is added **in the stage that creates the thing it sets up**, after being tested. The headings of those future parts are listed at the end so you know what is coming. They contain no instructions yet.
>
> **Verification status:** Part 2 was tested in a Linux cloud container (Node 22) and on the owner's Windows laptop (PowerShell, Node 24.20.0) as of Stage 2. **Part 3 was tested in the container against a real local MongoDB, and on 2026-11-23 on the owner's Windows laptop against a real MongoDB Atlas free cluster** (connection check and health page both succeeded). **Parts 4 and 5 were tested in the container (a live server, a real database and the Postman collection run with Newman: 11 requests, 19 checks, 0 failed) and then on the owner's Windows laptop against Atlas (first administrator created; every Postman request gave its expected result).** **Part 6 was tested in the container (a live server, a real database and the Postman collection run with Newman: 26 requests, 0 failed) and then on the owner's Windows laptop against Atlas (owner-reported: the new requests and all 12 refusals gave their expected results). Part 7 was tested in the container, and then on the owner's laptop against Atlas as PowerShell requests (the same checks, run by a Claude Code session in VS Code; the Postman clicks themselves were not repeated there). Part 8 was tested only as far as the cloud container allows (the app's tests, an Android bundle and Expo's development server answering); it was then opened on the owner's Android phone in Expo Go (owner-reported: it worked, and logging in and out worked). **Part 9 was tested in the container only (the app's real code against a real backend and MongoDB); it has not been run on the owner's laptop or phone.** If your result differs, copy the whole terminal text and send it to the assistant.

You will run FINDIT on **your own laptop**. The coding assistant writes code in the cloud and saves it to GitHub. You download it with Git, and then everything runs locally.

---

## Part 1. Get your laptop ready

### 1.1 Install these (all free)

| Tool | What it is | Get it from | Check it worked |
|---|---|---|---|
| **Node.js 22 (LTS)** | Runs the backend and the build tools | nodejs.org | `node --version` prints `v22.x.x` (or `v24.x.x`) |
| **npm** | Installs libraries (comes with Node.js) | included | `npm --version` prints a number such as `10.x.x` |
| **Git** | Downloads and saves versions of the code | git-scm.com | `git --version` prints `git version 2.x.x` |
| **Visual Studio Code** | Code editor | code.visualstudio.com | It opens |
| **Postman** | Lets you send test requests to the API | postman.com | It opens |

**About the Node.js version:** the project is developed on **Node 22** and has also been run successfully on **Node 24.20.0** (Windows). Either is fine. Odd-numbered versions such as Node 23 are not supported by the test tool (Jest 30).

Open a terminal (VS Code: **Terminal → New Terminal**) and run each check command. Send the assistant the output if anything looks different.

### 1.2 On your phone

Install **Expo Go** from the Google Play Store. You do not need an account to start.

### 1.3 Accounts to create later (do not create them yet)

You will be guided through each one at the stage that needs it:

| Account | Needed at | Cost |
|---|---|---|
| MongoDB Atlas | Stage 3 | Free |
| Cloudinary | Stage 9 | Free ([Part 10](#part-10-photos-set-up-cloudinary-stage-9)) |

### 1.4 Get the code

The code is saved to your GitHub repository. In the terminal, in the folder where you want the project:

```bash
git clone https://github.com/efi101osh-web/FINDIT.git
cd FINDIT
```

If the repository is private, Git will ask you to sign in to GitHub.

Later, each time the assistant says new work has been saved, update your copy with:

```bash
git pull
```

**What success looks like:** you see a `documentation` folder containing the files listed in [README.md](README.md).

### 1.5 Where the Git branch fits (plain English)

A *branch* is a separate draft of the project. `main` is conventionally the "official" draft. Since 2026-12-05 the project has one branch, `main` (it used to be called `claude/beautiful-clarke-jsqjs1`; the branch was renamed, nothing in it changed, D-053). All the work lives there, which is perfectly fine. A copy made before that date has the old name; see section 1.6.

### 1.6 If your laptop copy was made before 2026-12-05 (one-time re-sync)

On 2026-12-05 the commit messages were tidied and the branch was renamed to `main` (D-053). Every file is the same, but the commits have new ids, so a plain `git pull` will not work on an older copy. In PowerShell, in the `FINDIT` folder, first check that nothing is waiting to be saved:

```powershell
git status
```

If it lists changed files that you want to keep, stop and ask the assistant. If it says `nothing to commit, working tree clean`, run these one at a time:

```powershell
git fetch origin --prune
```

```powershell
git branch -m claude/beautiful-clarke-jsqjs1 old-history-backup
```

```powershell
git checkout -B main origin/main
```

**What success looks like:** `git status` says `On branch main` and `Your branch is up to date with 'origin/main'`. Your `.env` files and `node_modules` folders are not touched (Git ignores them). The old copy of the history stays on the local branch `old-history-backup` until you delete it with `git branch -D old-history-backup`. After this, `git pull` works as before. If the rename on GitHub has not happened yet, `git fetch` will still show `claude/beautiful-clarke-jsqjs1`; use that name instead of `main` in the last command.

---

## Part 2. Install the backend and run its tests

**Goal:** download the libraries and run the automated tests. This needs **no database and no accounts**, and it proves your laptop and the project work together.

### 2.1 Get the latest code

In a terminal, inside the `FINDIT` folder:

```bash
git pull
```

### 2.2 Open the backend folder

In VS Code: **File → Open Folder → FINDIT**, then **Terminal → New Terminal**, and:

```bash
cd backend
```

### 2.3 Install the libraries

Use `npm ci` ("clean install"). It installs exactly the versions recorded in `package-lock.json` and **never rewrites that file**. (Plain `npm install` can rewrite it on your computer, and then `git pull` refuses to run; see the troubleshooting table.) Run it again after any `git pull` that changes `package.json` or `package-lock.json`:

```bash
npm ci
```

**Success looks like:** a line such as `added 431 packages` (a couple fewer on Windows is normal) and no red `ERR!` lines. Yellow `deprecated` warnings and a note about "moderate severity vulnerabilities" are expected and harmless. They come from the test tool, not our code. **Do not run `npm audit fix --force`.**

### 2.4 Run the automated tests

```bash
npm test
```

**Success looks like:**

```text
[tests] Database tests are SKIPPED. Run "npm run test:db" to include them (first run downloads MongoDB once; see the setup guide).

Test Suites: 9 skipped, 13 passed, 13 of 22 total
Tests:       240 skipped, 341 passed, 581 total
```

*(The numbers grow as the project grows. They are correct for the Stage 6 code; an older checkout shows smaller numbers.)*

The **156 skipped** tests are the ones that need a real MongoDB. They are deliberately skipped on your laptop (the program they need is a large one-time download, see 3.10), and they are run by the assistant on every change. A skipped test is never counted as passed. What matters for you: **0 failed**.

### 2.5 If something goes wrong

| What you see | Meaning and fix |
|---|---|
| `'npm' is not recognized` / `command not found` | Node.js is not installed, or the terminal was opened before installing it. Install Node 22 or 24 and **close and reopen VS Code** |
| `EBADENGINE` warning, or tests will not start | Your Node.js version is not supported. Run `node --version`. Use **22.x or 24.x** |
| `running scripts is disabled on this system` (Windows PowerShell) | PowerShell's safety setting is blocking npm's script. Type `npm.cmd` instead of `npm` (same program), or use Command Prompt |
| `git pull` says *"Your local changes to the following files would be overwritten by merge: backend/package-lock.json"* | `npm install` rewrote that file on your computer and Git is protecting it. Nothing of yours is lost. Run `git status` (only `package-lock.json` should be listed), then `git restore package-lock.json`, then `git pull`, then `npm ci`. If `git status` lists other files you did not change on purpose, send the output before restoring |
| Postman says `Error: read ECONNRESET` on a request that should work | A connection that had sat idle was reused just as the server closed it. Press **Send** again. (Updated servers keep idle connections open for 65 seconds instead of 5, which prevents it.) |
| Postman says `Error: connect ECONNREFUSED 127.0.0.1:4000` | The server is not running. Start it with `npm run dev` and wait for the `FINDIT API is running` line. Keep that window open |
| `git pull` ends with `Unlink of file '.git/objects/pack/pack-....idx' failed. Should I try again? (y/n)` | Windows Git tried to tidy an old internal file that another program (often VS Code or antivirus) had open. It is harmless. Type `n` and press Enter, then check with `git status` and `git log -1 --oneline` that you are on the latest commit. If the terminal looks frozen, press `Ctrl+C`, or close it and open a new one |
| Any test says **failed** | Copy the **whole** terminal text and send it to the assistant |

---

## Part 3. Create the free database and run the server

**Goal:** create your own free database in the cloud (MongoDB Atlas), connect FINDIT to it, and see the health check say `"database":"connected"`.

> The Atlas website changes its screens from time to time. The steps below describe *what* to do, based on how the screens looked when this was first tested. Button names may look slightly different. If you get stuck, describe what you see, or send a screenshot with **every password and connection string covered**.
>
> **Golden rule:** your *connection string* contains your database password. **Never paste it into chat, commit it, screenshot it or share it.** It lives only in `backend/.env`, which Git ignores.
>
> **If a password ever appears anywhere except your private `.env`** (a chat, an email, a screenshot, a screen share), treat it as leaked and replace it straight away. In Atlas open **Database Access**, create a new user with a new password, delete the old user, and update `.env`. It takes about three minutes, and it makes the leaked password useless. When you need help with something that contains a password, replace the password with `***` first.

### 3.1 Create an Atlas account

Go to <https://www.mongodb.com/atlas> and choose **Try Free**. You can use **Sign up with Google**, or fill in the form (first name, last name, email and a strong password; Company is optional). Verify your email if asked and answer the welcome questions (any answers are fine). The account password is **not** the database password you create later.

### 3.2 Create a free cluster

On the **Set up your cluster** screen:

- **Free (M0)** must be selected. This is the free tier, and **no payment card is needed**. If Atlas asks for card details for the free option, stop and tell the assistant.
- **Name:** `Cluster0` is fine. Our code does not care what it is called.
- **Preload sample dataset:** leave it **unticked**. We do not need the example data.
- **Region:** the one nearest to you (for example Paris).
- **Do not** click *"Skip - I'm here for something else"*.

Click **Create** and wait a minute or two.

### 3.3 Create a database user with limited rights

Atlas shows a quick setup screen. It **adds your current IP address automatically** and **creates a first database user with the powerful "Atlas Admin" role**. FINDIT does not need that much power, so we create a limited user instead:

1. In the left menu open **Database Access** → **Add New Database User**.
2. Authentication method: **Password**. Username: `findit_app`.
3. Password: make your own, **letters and digits only**, at least 12 characters (special characters can break the connection string). Save it in a private place such as a password manager, **not** in the project and **not** in chat.
4. Built-in role: **Read and write to any database**.
5. Leave **Custom Roles**, **Specific Privileges** and **Restrict Access** alone (nothing selected), and keep **Temporary User turned OFF**. A temporary user is deleted automatically, and your app would suddenly stop connecting.
6. Click **Add User**.
7. Back in the list, **delete the automatically created Atlas Admin user** (**Delete** next to it). From now on only `findit_app` can connect.

### 3.4 Check your computer is allowed to connect

In the left menu open **Network Access**. Your current IP address should already be on the list (Atlas added it during setup). If not, choose **Add IP Address** → **Add Current IP Address** → **Confirm**.

Atlas only accepts connections from addresses on this list. **When you change network** (home Wi-Fi, campus Wi-Fi, a phone hotspot), your address changes and you must add the new one. It is the most common reason for connection failures. For a short demo on an unknown network you can choose **Allow access from anywhere**, which is less secure, so remove it afterwards.

**On mobile data, a MiFi or a phone hotspot, use "Allow access from anywhere" while you develop.** Mobile networks share one public address between many customers and change it often (sometimes within minutes), so an entry for "your current address" can stop working while you are using it. This is safe enough for development because the database holds only test data, the database user has limited rights, and the password is strong. Tighten it again before real use.

### 3.5 Get the connection string

Go to **Database** → find your cluster → **Connect** → **Drivers** → **Node.js**. Leave **Enable network compression** unticked. Atlas shows a connection string in one of two shapes. **Both work with FINDIT:**

```text
mongodb+srv://<db_username>:<db_password>@cluster0.abc12.mongodb.net/?appName=Cluster0
```

or a longer one with three server names:

```text
mongodb://<db_username>:<db_password>@ac-abc12-shard-00-00.abc12.mongodb.net:27017,ac-abc12-shard-00-01.abc12.mongodb.net:27017,ac-abc12-shard-00-02.abc12.mongodb.net:27017/?ssl=true&replicaSet=atlas-abc12-shard-0&authSource=admin
```

Atlas also shows example code (`import { MongoClient } ...`). **Ignore it.** FINDIT already contains its own connection code, and you only need the address.

Replace `<db_username>` with `findit_app` and `<db_password>` with your password, **removing the `<` and `>` signs too**.

### 3.6 Create your private settings file

In the `backend` folder, copy the example file to a new file named `.env`:

```bash
cp .env.example .env
```

On Windows Command Prompt or PowerShell use `copy .env.example .env` instead. Open `backend/.env` in VS Code and make the line read:

```text
MONGODB_URI=<your finished connection string>
```

Rules for that line: the label `MONGODB_URI=` appears **only once, at the very start**; the string follows it **directly**; **one line, no quotes, no spaces, no `<` or `>`**. Save with Ctrl+S. Then check Git ignores the file: run `git status`. `.env` must **not** appear in the list.

To check the start of the line without showing the password, run this (it prints only the first 20 characters):

```powershell
Get-Content .env | Where-Object { $_ -notlike '#*' -and $_ -like '*mongo*' } | ForEach-Object { $_.Substring(0, [Math]::Min(20, $_.Length)) }
```

A correct file prints `MONGODB_URI=mongodb:` and `MONGODB_DB_NAME=find`.

### 3.7 Check the connection

```bash
npm run check:db
```

**Success looks like this** (the version and address will differ a little):

```text
Connecting to MongoDB (waiting up to 10 seconds)...
SUCCESS: connected to MongoDB.
  Database name : findit
  Server version: 8.0.x
  Server address: ac-abc12-shard-00-00.abc12.mongodb.net
```

This command only *reads*: it never changes your data, and it never prints your password, so it is safe to paste its output to the assistant. If it fails, it explains what to check. See 3.9.

### 3.8 Start the server

```bash
npm run dev
```

**Success looks like:**

```text
> findit-backend@0.1.0 dev
> node --watch src/server.js

Connected to MongoDB (database "findit").
FINDIT API is running (development mode).
Health check: http://localhost:4000/api/v1/health
Press Ctrl+C to stop.
```

Open <http://localhost:4000/api/v1/health>. You should see `"database":"connected"`:

```json
{"success":true,"data":{"status":"ok","database":"connected","uptimeSeconds":12,"time":"2026-11-22T15:00:00.000Z"}}
```

If Windows shows a firewall pop-up for Node.js, choose **Allow access on private networks**. Stop the server with **Ctrl+C** (on Windows, type `Y` if it asks `Terminate batch job (Y/N)?`).

### 3.9 If something goes wrong

The program explains problems in plain words. The common ones:

| Message starts with | Meaning and fix |
|---|---|
| `Settings problem: MONGODB_URI is not set` | The `.env` file is missing, is in the wrong folder (it must be inside `backend`), or the line is empty. Redo 3.6 |
| `Invalid MONGODB_URI. The value starts with "MONGODB_URI=" again` | The label was pasted twice. Delete the second `MONGODB_URI=` so the line reads `MONGODB_URI=mongodb://...` |
| `Invalid MONGODB_URI. It must start with ...` | Something comes before `mongodb`. Run the 20-character check in 3.6 to see the start of the line, and remove whatever precedes `mongodb` |
| `MONGODB_URI still contains a placeholder` | You left `<db_username>` or `<db_password>` in. Replace the whole placeholder including the `<` `>` |
| `The database rejected the username or password` | Wrong username or password, or the password has special characters. In Atlas → Database Access, edit the user and set a new letters-and-digits password. Update `.env` |
| `The database did not answer in time` | **Most often your IP address is not allowed:** redo 3.4 (on mobile data or a MiFi choose *Allow access from anywhere*, and wait until it shows Active). **On a slow or mobile connection, give it longer:** add the line `MONGODB_TIMEOUT_MS=30000` to `backend/.env` (it waits 30 seconds instead of 10), save, and try again. Also check your internet, a VPN, and that the cluster is not paused. To test whether your network can reach Atlas at all, run `Test-NetConnection <the first server name after the @ in your connection string> -Port 27017` and look for `TcpTestSucceeded : True`. If it says `False`, this network blocks the database port: try another network (home or campus Wi-Fi, or a phone hotspot that worked before). **If it says `True` and `check:db` still times out, the network is fine and Atlas itself is refusing your computer's address: redo 3.4.** (This was the cause on 1 December 2026 on the MTN MiFi, whose public address changes; *Allow access from anywhere* fixed it.) The long "IP whitelist" sentence in the message is printed for any timeout, so on its own it does not prove the address is the cause |
| `The database address could not be found` | The part after `@` in the connection string is wrong, or you are offline. Copy the string from Atlas again |
| `Port 4000 is already in use` | Another program uses the port. Close it, or add `PORT=4001` to `backend/.env` |

If it is none of these, copy the **whole** terminal text and send it. (The tool hides your password in its messages, but check before pasting.)

### 3.10 Optional: run the database tests on your laptop

**You can skip this.** The assistant runs these tests on every change in its own environment. Running them yourself needs a **one-time download of a test copy of MongoDB: about 500 to 800 MB on Windows**. It is stored in your user folder (outside the project) and reused. Only do this on a good connection, with a few GB of free disk space (my estimate; I have not measured it on Windows).

```bash
npm run test:db
```

On success you will see `Tests: 581 passed, 581 total` (a smaller number on an older checkout). This test database is created in memory and thrown away afterwards. **It never touches your Atlas database.**

---

## Part 4. Create your first administrator account

**Goal:** make the server ready for logins and create the first administrator in your Atlas database. FINDIT has **no public way to become an administrator**: sign-up only ever creates regular users, so you create the first administrator yourself, on your own computer.

### 4.1 Get the latest code

In the `backend` folder:

```bash
git pull
```

```bash
npm ci
```

```bash
npm test
```

You should see `Tests: 60 skipped, 150 passed, 210 total` on the Stage 4 code (later stages show larger numbers), with 0 failed.

### 4.2 Make a secret key for logins

```bash
npm run make:secret
```

It prints one long line of 96 letters and digits. **Copy it.** This key signs the "tickets" (tokens) people receive when they log in. Anyone who has it could forge a login, so it lives **only** in `backend/.env`. Never paste it into chat or commit it. (If it ever leaks, run this command again to make a new one. Everyone is then simply logged out.)

### 4.3 Add the new settings to `.env`

Open the `backend/.env` file you already have (do **not** copy `.env.example` over it, or you would lose your database setting). Add these four lines at the bottom, replacing every `<...>` part **including the `<` and `>` signs**:

```text
JWT_SECRET=<paste the 96-character key here>
SEED_ADMIN_EMAIL=<the email you will log in with as administrator>
SEED_ADMIN_PASSWORD=<a strong password: 8 or more characters with at least one letter and one number>
SEED_ADMIN_NAME=<your name>
```

Rules: no quotes, no spaces around `=`, each label appears only once, one line each. Choose a password you have never used anywhere else (12 or more characters is better), and **do not paste it into chat**. Save with Ctrl+S.

### 4.4 Create the administrator

```bash
npm run seed:admin
```

**Success looks like** (with your email):

```text
SUCCESS: you@example.com is now an administrator.
NEXT: delete the SEED_ADMIN_PASSWORD line from backend/.env. It is not needed any more.
```

The script never prints your password. It is safe to run again: it will say `Nothing to do: ... is already an administrator`, and it never changes an existing password.

### 4.5 Remove the password from `.env`

Delete the whole `SEED_ADMIN_PASSWORD=...` line from `backend/.env` and save. It was only needed once, and a password does not belong in a file for longer than necessary.

### 4.6 Start the server

```bash
npm run dev
```

**Success looks like** the same as before: `Connected to MongoDB (database "findit").` then `FINDIT API is running (development mode).` and the health-check line. Leave it running for Part 5.

### 4.7 If something goes wrong

| Message starts with | Meaning and fix |
|---|---|
| `Settings problem: JWT_SECRET is not set` | The `JWT_SECRET=` line is missing, empty or misspelled in `backend/.env`. Redo 4.2 and 4.3 |
| `Invalid JWT_SECRET. It is too short` | Paste the **whole** 96-character line from `npm run make:secret`, with nothing cut off |
| `Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in backend/.env first` | Those two lines are missing or empty. Redo 4.3 |
| `Could not create the administrator: SEED_ADMIN_PASSWORD: Password must contain...` | The password is too weak. It needs 8 or more characters with at least one letter and one number |
| `Could not create the administrator: SEED_ADMIN_EMAIL: Enter a valid email address.` | The email is not valid. Check for typos or leftover `<` `>` |
| `... already exists as a regular account, so nothing was changed` | That email has already signed up as a normal user. To make it an administrator on purpose, run `npm run seed:admin -- --promote` |

---

## Part 5. Try the API with Postman

**Goal:** use FINDIT's API by clicking buttons, check that login works, and see the safety rules refuse bad requests. Postman is a free tool for sending requests to an API and checking the replies.

### 5.1 Open Postman and import the requests

Open Postman (Part 1.1). It may ask you to create a free account. That is fine. Click **Import**, then choose the file `documentation/postman/FINDIT.postman_collection.json` from your `FINDIT` folder (drag it in or browse to it). A collection called **FINDIT API** appears in the left list.

*Postman changes its screens often. If yours looks different, describe what you see.*

### 5.2 Run the requests in order

The server from Part 4 must be running. Open the collection, click request **0. Health check**, then **Send**. Under the reply, the **Test Results** tab shows green **PASS** lines. Do the same for **1, 2, 3, 4, 5** in order:

| Request | What it does | What to look for |
|---|---|---|
| 0. Health check | Is the server and database up? | `database` is `connected` |
| 1. Register | Creates a brand-new throwaway test account (a fresh email every time) | Status **201**; `role` is `user`; no password hash in the reply |
| 2. Login | Logs in; the token is saved automatically | Status **200** |
| 3. Who am I | Shows the logged-in account | Status **200**; your test email |
| 4. Update my profile | Changes the name | Status **200** |
| 5. Change my password | Changes the password | Status **200** |

Then open the last folder, **Things that SHOULD be refused**, and send each request. For these, a green **PASS** means the refusal **worked**: signing up as an admin is refused, a wrong password is refused, no token is refused, and changing your email through the profile is refused.

You can also run everything at once: hover over the collection, click the **⋯** menu, choose **Run collection**, then **Run**. Everything should be green, with **0 failed**.

### 5.3 Check that your administrator works

Open the collection and go to its **Variables** tab. In the **Current value** column, type your administrator email and password into `adminEmail` and `adminPassword`, and save. Then send **Optional: log in as the ADMINISTRATOR**. You should get status **200**, and the test **this account is an administrator** passes. When you are done, **clear those two values** (do not share or export the collection while they are filled in).

### 5.4 If something goes wrong

| What you see | Meaning and fix |
|---|---|
| `Could not get any response` / `ECONNREFUSED` | The server is not running. Start it with `npm run dev` (Part 4.6) and look for the `FINDIT API is running` line |
| **3. Who am I** gives `401` | There is no token yet. Send **1. Register** or **2. Login** first, then try again |
| `429 RATE_LIMITED` | Too many failed logins for that email. Wait the number of seconds in the `Retry-After` header, or stop and restart the server (the counters live in memory) |
| **1. Register** says the email already exists | You edited its body by hand. Put `{{email}}` back, since the request normally makes a new email each time |
| `The database ... ` errors in the server window | See Part 3.9 |

Every **Register** creates a harmless test account in your Atlas database `findit`. They are fake data, and you can delete them later in Atlas under **Browse Collections**.

## Part 6. Report lost and found items (Stage 5)

**Goal:** use the new item features by clicking in Postman: see the campus place options, report a lost item and a found item, look at your own reports, edit one, close one, and watch the safety rules refuse bad requests. The data you create is fake test data.

**Uses:** your Atlas database. Use your **phone's hotspot** if the MiFi cannot reach Atlas (Part 3.9).

### 6.1 Get the latest code

In the `backend` folder, run these one at a time:

```bash
git pull
```

```bash
npm ci
```

```bash
npm test
```

**Success looks like:** `Tests: 113 skipped, 237 passed, 350 total` and **0 failed** (these are the Stage 5 numbers; later stages show larger ones). (If `git pull` complains about `package-lock.json`, run `git restore package-lock.json` and then `git pull` again.)

### 6.2 Start the server

```bash
npm start
```

**Success looks like:** `Connected to MongoDB (database "findit").` then `FINDIT API is running (development mode).` Leave this window open. The first time, the server also creates the new `items` collection and its indexes in Atlas; that takes a second.

### 6.3 Replace the Postman collection

The collection grew from 11 to 26 requests. In Postman, delete the old **FINDIT API** collection (right-click it, then **Delete**), then **Import** `documentation/postman/FINDIT.postman_collection.json` again (Part 5.1).

### 6.4 Run the new requests in order

Send **0** to **5** again first (they sign you up as a new throwaway tester and log you in), then:

| Request | What it does | What to look for |
|---|---|---|
| 6. See the place options | Asks the server which places exist | Status **200**. In the reply, `MALE_HALLS` has a list of halls and `LIBRARY` asks for a description |
| 7. Report a LOST item | Reports lost headphones, last seen in the library | Status **201**. `status` is `OPEN`, `isMine` is `true`, and you can see your own `privateDetails` |
| 8. Report a FOUND item | Reports found keys, near a male hall (Winslow) | Status **201**. `reportType` is `FOUND` |
| 9. My reports | Lists the reports you made, newest first | Status **200**. Both reports are there, and **no** private details appear in the list |
| 10. View one of my reports | Opens the found item in full | Status **200**. You see `privateStorageLocation` (only you and administrators can) |
| 11. Edit my LOST report | Changes the brand, and moves the place to a female hall | Status **200**. Only the fields you sent changed |
| 12. Close my LOST report | "Found it myself" | Status **200**. `status` is `CLOSED` |

Then open the folder **Things that SHOULD be refused** and send the new requests at the bottom. A green **PASS** means the refusal **worked**: a future date, a status sent by the client, a hall that is not on the list, no login, closing twice, editing a closed report, an unknown report and an oversized page are all refused.

If you use **Run collection**, the request named **Optional: log in as the ADMINISTRATOR** will show red unless you filled in your administrator details (Part 5.3). That is expected and not a problem with the code.

### 6.5 Try the place rules yourself

Open **7. Report a LOST item**, go to **Body**, and change `"generalLocation"` to `"MALE_HALLS"` and `"locationDetail"` to `"Nyberg"`, then **Send**. You should get **400**, with a message that the hall must be one of the listed places (Nyberg is a female hall). Change `"locationDetail"` to `"Winslow"` and **Send**: now it works. Put the request back to how it was before you move on, or re-import the collection.

### 6.6 Look at the data in Atlas (optional)

In Atlas, open your cluster, click **Browse Collections**, then database `findit`. A new collection **items** holds your test reports, next to **users**. The private details are stored there (it is your own database), but the API only shows them to the reporter and to administrators.

### 6.7 If something goes wrong

| What you see | Meaning and fix |
|---|---|
| `ECONNREFUSED` | The server is not running. Start it with `npm start` |
| Request 7 or 8 returns **400** about `dateOccurred` | The request fills in today's date by itself. If you pasted your own body, use the form `2026-11-24` and a date within the last year, not later than tomorrow |
| Requests 9 to 12 return **404** or the URL shows `{{foundItemId}}` | Requests 7 and 8 must be sent first in the same session, because they save the report ids. Send **7** and **8** again |
| **11** or **12** returns **409** | The report was already closed. Send **7** again for a fresh one |
| **401** | The token is missing. Send **2. Login** again |

### 6.8 What to tell the assistant

Please tell it: (1) the `npm test` result line, and (2) whether requests 6 to 12 and the refusals all gave what the table says (or which one did not, with the reply text, **after replacing any email or token with `***`**).

---

## Part 7. Browse and search reports (Stage 6)

**Goal:** use the new list of everyone's reports by clicking in Postman: browse it, search by part of a word, filter and sort, and watch the safety rules refuse bad requests. The data is fake test data.

**Uses:** your Atlas database. Use your phone's hotspot if your other network cannot reach Atlas (Part 3.9).

### 7.1 Get the latest code

In the `backend` folder, run these one at a time:

```bash
git pull
```

```bash
npm ci
```

```bash
npm test
```

**Success looks like:** `Tests: 240 skipped, 341 passed, 581 total` and **0 failed**.

### 7.2 Start the server

```bash
npm start
```

**Success looks like:** `Connected to MongoDB (database "findit").` then `FINDIT API is running (development mode).` Leave the window open.

### 7.3 Replace the Postman collection

The collection grew from 26 to 35 requests. In Postman delete the old **FINDIT API** collection (right-click, then **Delete**) and **Import** `documentation/postman/FINDIT.postman_collection.json` again (Part 5.1).

### 7.4 Run the requests in order

Send **0 to 12** first (they make a new test account, report a lost and a found item, and close the lost one). Then:

| Request | What it does | What to look for |
|---|---|---|
| 13. Browse everyone's reports | The public list of reports | Status **200**. Your found keys are in it. The lost report you **closed** in request 12 is **not**. Nothing private shows, and no one's name or email |
| 14. Search by PART of a word | Searches for `lanyar` | Status **200**. It finds the keys report ("lanyard"), even though only part of the word was typed |
| 15. Filter and sort | Found keys only, newest event first, 5 per page | Status **200**. Every card is a FOUND report in the KEYS category |
| 16. Search with pattern characters | Searches for the text `(.*)+$` | Status **200** and an **empty list**. Those characters are treated as plain letters, not as a pattern that matches everything |

Then open **Things that SHOULD be refused** and send the **five new requests at the bottom**. A green **PASS** means the refusal **worked**: a one-letter search, asking for closed reports, asking for 500 reports at once, a filter trick (`category[$ne]=KEYS`), and a date range the wrong way round are all refused.

If you use **Run collection**, the **Optional: log in as the ADMINISTRATOR** request shows red unless you filled in your admin details (Part 5.3). That is expected.

### 7.5 Try your own searches

Click request **13**, and in the address bar change the end of the address to one of these, then **Send**:

| Add this after `/items` | What it does |
|---|---|
| `?q=keys` | Reports that mention "keys" |
| `?q=winslow` | Reports in a hall called Winslow (the hall name you picked from the list) |
| `?q=residence` | Reports in any hall of residence (the zone's name is searched too) |
| `?q=black%20headphones` | Reports that contain **both** words (use `%20` for a space) |
| `?reportType=FOUND&colour=RED` | Found items that are red |
| `?location=MALE_HALLS&sort=eventOldest` | Reports in male halls, oldest first |
| `?limit=2&page=2` | The second page, 2 reports per page |

Searching for a secret does not work, on purpose: text you put in the **private details** of a report (for example `green rubber cap`) is never searched.

### 7.6 If something goes wrong

| What you see | Meaning and fix |
|---|---|
| `ECONNREFUSED` | The server is not running. Start it with `npm start` |
| **401** | The token is missing. Send **2. Login** again |
| Request 13 or 14 does not find your keys | Requests **7 and 8** must be sent first in the same session. Send **8. Report a FOUND item** again, then try again |
| **400** on a search | The search text is shorter than 2 characters, or one of the values is not allowed. Read the message in the reply |
| The list contains reports you do not recognise | Every time you run the collection it makes new test reports, and the list shows all of them. They are harmless fake data |

### 7.7 What to tell the assistant

Please tell it: (1) the `npm test` result line, and (2) whether requests 13 to 16 and the five new refusals gave what the table says (or which one did not, with the reply text, **after replacing any email or token with `***`**).

---

## Part 8. Run the mobile app in Expo Go (Stage 7)

> **Since Stage 8 the app also needs the server running: see Part 9.** This part still shows how to start Expo and open the app. The notes below about "preview", "sample data" and "no server needed" describe Stage 7 and no longer apply.

**Goal:** see FINDIT on your phone for the first time. This step **needs no server and no Atlas**. The app runs on its own and shows clearly-labelled *preview* reports. Connecting it to the real server is Stage 8.

**You need:** your Android phone with **Expo Go** installed (the one that supports SDK 58), and the laptop and phone on the **same Wi-Fi**.

### 8.1 Get the latest code and install the app's libraries

In a terminal, go to the **inner** project folder (the prompt should end in `...\FINDIT\FINDIT>`), then run these one at a time:

```bash
git pull
```

```bash
cd mobile-app
```

```bash
npm ci
```

`npm ci` can take a few minutes the first time. Yellow warnings and a note about vulnerabilities are expected (see the status file, section 5). **Do not** run `npm audit fix --force`.

```bash
npm test
```

**Success looks like:** `Tests: 453 passed, 453 total` (a smaller number on an older checkout) and **0 failed**. The very first `npm test` after `npm ci` can be slow (a couple of minutes on a slower laptop), because Jest builds its memory the first time; later runs take about 20 seconds. (If it prints a warning that "Backend comparison tests are SKIPPED", run `npm ci` once in the `backend` folder, then try again. The numbers are then complete.)

### 8.2 Start the app

```bash
npx expo start
```

**Success looks like:** a **QR code** in the terminal, and lines such as `Metro waiting on exp://192.168...`. Leave this window open.

If Windows asks whether to allow **Node.js** through the firewall, see 8.5 before choosing.

### 8.3 Open it on your phone

1. Open **Expo Go** on the phone.
2. Tap **Scan QR code** and point the camera at the QR code in the terminal. (If you do not see that option, use your phone's camera app and tap the link it shows.)
3. The first start takes a minute, because the app is being built. You should see **FINDIT** and the Welcome screen.

### 8.4 Try it

- **Welcome:** FINDIT's purple look, the tagline "Find. Report. Reclaim.", and two buttons.
- **Create an account** or **Log in:** try pressing the button with the boxes empty. You should get clear messages under each box. Then enter any email that looks real (for example `amina.yusuf@example.com`) and a password such as `Sunrise2026`. In this preview any valid-looking details open the sample app, and a blue note says so.
- **Home:** a greeting with your name, two big buttons, a search box and a list of sample reports. Try the **All / Lost / Found** buttons, and pull the list down to refresh.
- **Bottom tabs:** Home, Search, Report and My reports (these three say what is coming next), and **Profile**.
- **Profile:** your name and email, and **Log out**, which takes you back to Welcome.

Please also look for anything that seems wrong: text cut off, buttons hard to tap, something hidden behind the phone's top or bottom bar.

### 8.4b Try the new screens (checkpoint 7b)

After logging in, these are real now (still on sample data; the app says so):

- **Home:** tap any report card to open it.
- **Report details:** a report that is not yours shows only public facts. Open **Black wireless headphones** or **Student ID card** (marked "Your report") to see the **private box** that only you can see, and the **Edit report** and **Close report** buttons. The ID card is "under verification", so it has no edit or close buttons and says why.
- **Report tab:** choose **I lost something** or **I found something**. Try the place question: pick **Halls of residence (male)** and a second list of every hall appears (including Emerald Hall and Topaz Hall). Pick **Church or chapel** and you get the list of churches with a search box. Pick **Library** and you are asked for a short description instead. Use the **Today / Yesterday** buttons for the date. Press **Submit report** with boxes empty to see the messages, then fill it in and submit: your new report opens, with your private details shown.
- **Edit report:** change something and **Save changes**. Press it again with nothing changed to see "Nothing has changed yet." Change the place to another area and notice the old hall or description is cleared.
- **Close report:** you are asked first. After closing, the report disappears from Home and Search but stays in **My reports** marked **Closed**.
- **Search tab:** try `head`, `lanyar`, `winslow`, `residence`, `black headphones`. Open **More filters** for category, colour, place and order. A search for a private detail (for example `earcup`) finds nothing, on purpose.
- **My reports tab:** only your reports, with All / Lost / Found.

Reports you make are kept on the phone only until you close the app completely. That is expected for now.

### 8.5 If it will not connect

| What you see | Meaning and fix |
|---|---|
| Windows asks to allow **Node.js** through the firewall | Your Wi-Fi may be classed as **Public**. Tick **Private networks** if offered. If the phone still cannot connect, try the next rows. Do not open it on a public network you do not trust, because it makes your laptop reachable there |
| Expo Go says **"Could not connect to the server"** or hangs | The phone cannot reach the laptop. Check both are on the **same** Wi-Fi. Some campus Wi-Fi stops devices from talking to each other. Try your **phone's hotspot**: switch the laptop onto it, stop the app with `Ctrl+C`, and run `npx expo start` again |
| Still nothing | Try `npx expo start --tunnel`. It may offer to install a helper (`@expo/ngrok`); say yes. It works through the internet, so it is slower but does not need the phone and laptop to see each other |
| Expo Go says the project is for an **incompatible SDK version** | Tell the assistant exactly what it says. The project can be re-created for the SDK your Expo Go supports |
| A **red error screen** in the app | Copy all the text on it and send it to the assistant |
| `npm ci` fails | Copy the whole terminal text and send it to the assistant |

### 8.6 What to tell the assistant

(1) The `npm test` result line. (2) Whether the Welcome screen appeared on your phone, and which network worked (same Wi-Fi, hotspot or tunnel). (3) Which of the 7b screens in 8.4b you tried, and which did not work. (4) Anything that looked wrong, a screenshot if you can (nothing private appears in the sample app).

---

## Part 9. Connect the app to the server (Stage 8)

**Goal:** the app stops showing sample reports and uses your real server and your real Atlas database. Accounts, reports and edits are now saved for real.

**You need:** the backend running on the laptop (Part 3), Expo running on the laptop (Part 8), and your phone able to reach **both**. That is the important part: Expo uses one "door" on the laptop (port 8081, which the QR code uses) and the server uses another (port 4000). The QR code working does **not** prove the server door is open, so there is a test for it below.

### 9.1 Get the latest code

In the inner project folder (prompt ending `...\FINDIT\FINDIT>`), run these one at a time:

```bash
git pull
```

```bash
cd mobile-app
```

```bash
npm ci
```

This time a library was added (`expo-constants`), so `npm ci` is needed. Then:

```bash
npm test
```

**Success looks like:** `Tests: 453 passed, 453 total` and **0 failed** (the very first run can be slow; later runs take seconds).

### 9.2 Start the server

Open a **second** terminal (Terminal, New Terminal), go to the backend folder and start it:

```bash
cd ..\backend
```

```bash
npm start
```

**Success looks like:** `Connected to MongoDB (database "findit").` and `FINDIT API is running`. Leave it open. If it cannot reach Atlas, see Part 3.9 (use your phone's hotspot, check Atlas Network Access).

### 9.3 Check that your phone can reach the server (the key test)

1. On the laptop, find its Wi-Fi address. **The easy way:** when the backend starts it prints lines such as `http://192.168.0.197:4000/api/v1/health   (Wi-Fi)`; use the one marked **Wi-Fi** (or your hotspot). If you see several, the others belong to virtual adapters such as WSL; ignore them. **The other way:** in PowerShell run `ipconfig` and look under **Wireless LAN adapter Wi-Fi** for **IPv4 Address** (for example `192.168.0.197`).
2. On your **phone**, open **Chrome** and type this address, using your own number:

```text
http://192.168.0.197:4000/api/v1/health
```

**Success looks like:** a short line of text that includes `"status":"ok"` and `"database":"connected"`.

**If it does not load:**
- The phone and laptop must be on the **same Wi-Fi** (not mobile data, and not a guest network).
- **Windows Firewall** may be blocking port 4000. When you started the server Windows may have asked to allow **Node.js**: choose **Private networks**. If it did not ask, open **Windows Security, Firewall & network protection, Allow an app through firewall**, find **Node.js JavaScript Runtime**, and tick **Private**.
- If this is your **home** Wi-Fi and Windows calls it **Public**, change it to **Private** (Settings, Network & internet, Wi-Fi, your network, Network profile type). Do not do this on a public or campus Wi-Fi.
- Still stuck: use your phone's **hotspot** for the laptop, as in Part 3.9, and use the laptop's address on that network.

### 9.4 Start the app

In the first terminal (inside `mobile-app`):

```bash
npx expo start
```

Scan the QR code with Expo Go as before.

### 9.5 Try it for real

1. **Profile tab, Connection card:** it shows the server address the app is using (it should be your laptop's address with `:4000`). Tap **Check connection**. **Success looks like:** *Connected. The server is running and its database is connected.*
2. **Create an account** with a new email and a password (the sample account from the preview does not exist in the real database). Look in Atlas, **Browse Collections**, database `findit`, collection `users`: your account is there.
3. **Report something lost** (Report tab). It opens. Look in Atlas under `items`: it is there too.
4. **Search** for it with part of a word. **Edit** it, then **Close** it. The report leaves Home and Search but stays in **My reports** marked Closed.
5. **Profile, Edit profile:** add a phone number. **Change password**, then log out and log in with the new one.
6. **Close the app completely** (swipe it away) and open it again from Expo Go: you should still be logged in (the saved login).
7. Turn off the server window (`Ctrl+C`), then pull down to refresh Home: the app should say it could not reach the server, with a **Try again** button, and not crash. Start the server again and press **Try again**.

All the accounts and reports you make are fake test data in your Atlas database. You can delete them later in Atlas under **Browse Collections**.

### 9.6 If something goes wrong

| What you see | Meaning and fix |
|---|---|
| *Could not reach the server...* | The phone cannot reach port 4000 on the laptop. Redo 9.3 |
| *The server sent a reply the app could not read... Is this the FINDIT server?* | The app is talking to something that is not FINDIT. Look at the address on the Profile card, or in the login screen's error, and compare it with the laptop's address |
| The Connection card shows a strange address, or Expo was started with `--tunnel` | The app works out the server's address from Expo's. A tunnel hides it. Create a file `mobile-app/.env.local` containing one line, `EXPO_PUBLIC_API_URL=http://YOUR-LAPTOP-ADDRESS:4000/api/v1`, then restart Expo with `npx expo start --clear` (`mobile-app/.env.example` explains it) |
| *Too many attempts. Please wait about N minutes* | Too many failed logins. Wait the time shown, or restart the server (the counters live in memory) |
| *Incorrect email or password* | Check the email and password. The preview's sample account does not exist in the real database; use **Create an account** |
| The server window shows an error when you use the app | Copy the text (with any email or token replaced by `***`) and send it to the assistant |

### 9.7 Optional: check the app's code against your real server

With the backend running, in the `mobile-app` folder (PowerShell):

```bash
$env:FINDIT_LIVE_API="http://localhost:4000/api/v1"
```

```bash
npm run test:live
```

**Success looks like:** `Tests: 23 passed, 23 total`. It creates fake accounts (`@example.com`) and reports in your Atlas database. Each run uses **3 of the 20 sign-ups the server allows per hour**; if you run it more than about 6 times in an hour you will see a `Too many attempts` failure. That is the server's limit working, not a fault: wait, or restart the server (`Ctrl+C`, then `npm start`) to reset it.

### 9.8 What to tell the assistant

(1) The `npm test` result line. (2) Whether the phone browser test in 9.3 worked. (3) What the Connection card showed after **Check connection**. (4) Which of the steps in 9.5 worked, and which did not (with the message shown).

### 9.9 Optional: web preview in your laptop's browser

**This is a preview, not a check of the phone app.** It lets you look at the screens on the laptop when the phone is not available. Anything that matters on the phone (Expo Go, the saved login, the keyboard, the screen edges, the phone reaching the laptop) is **not** tested by it. Only the phone checks in 9.5 count.

**Once:** the server must allow the preview's address. In `backend/.env`, find the existing line that starts with `CORS_ORIGINS=` and replace the **whole line** with:

```text
CORS_ORIGINS=http://localhost:5173,http://localhost:8081
```

No spaces, and the label appears only once in the file. (If there is no such line, add this one.) Save, then restart the server (`Ctrl+C`, then `npm start` in `backend`).

**Each time:** start the server (`npm start` in `backend`) and Expo (`npx expo start` in `mobile-app`), then press `w` in the Expo window, or open this in the laptop's browser:

```text
http://localhost:8081
```

Use `localhost`, not the `192.168...` address: only `http://localhost:8081` is on the allowed list. The same `npx expo start` serves the phone and the browser, so **run only one Expo at a time**.

**Known differences on the web (expected, not bugs in the phone app):**

| On the web | Why |
|---|---|
| **Close report** does nothing | The "Close this report?" question uses the phone's pop-up (`Alert.alert`), which a browser does not show. Close reports on the phone |
| After **Change password**, no message appears and the screen stays | Same reason. The password **is** changed; go back by hand |
| Reloading the page logs you out | The phone's secure storage (`expo-secure-store`) does not exist in a browser, so the login is not remembered |
| *Could not reach the server... your phone is on the same Wi-Fi* | On the web this usually means the `CORS_ORIGINS` line above was not changed, or the server was not restarted. The browser's console (`F12`) then says *blocked by CORS policy* |

---

## Part 10. Photos: set up Cloudinary (Stage 9)

**Goal:** the app can take or choose a photo for a report, and everyone can see it. The photos are kept by Cloudinary (free plan, no card needed). Your server sends each photo there; the app never holds a secret.

**You do this part yourself, because it needs your own account.** The three values at the end are secrets (the API key and secret). Never paste them into a chat, a message or a file that is committed. If you ever do, make a new secret on the Cloudinary dashboard.

### 10.1 Create the free account

1. In your browser go to **cloudinary.com** and choose **Sign up for free**. Use your email (or Google). A card is not needed.
2. Confirm your email if it asks, and sign in. If it asks what you will use it for, any answer is fine (for example "developer, building an app").
3. Open the **Dashboard** (the home page after signing in). Find the three values below. Cloudinary changes the menu names from time to time; if you cannot see them, look for **API Keys** or **Go to API Keys**.
   - **Cloud name** (a short name, not a secret)
   - **API Key** (a number)
   - **API Secret** (a long mix of letters and digits; click the eye icon to show it)

   **Use the key named Root, or give your key the Master Admin role.** On Cloudinary every key has a *role* that decides what it may do, and the **Root** key (the first one, made with your account) always has full rights. A key you create later can end up with a limited role: it is accepted when `check:photos` asks, but every upload is refused with `Request forbidden due to missing permissions (actions=["create"])`. That happened on the owner's account (2026-12-05). To fix a later key: **Settings, API Keys**, click the three dots next to it, **Assign Roles**, tick **Master Admin**, save, and type the code Cloudinary emails you (after the account's first 24 hours it asks for a code before changing roles or showing a secret). Master Admin gives that key full control of the Cloudinary account, which is fine for a student project as long as the key stays in `backend\.env`.

### 10.2 Put them in your private settings file

Open `backend\.env` in VS Code (it is the private file you already use; it is never uploaded). Add these three lines at the end, **each label only once**, and **replace the whole placeholder, including the < and > signs**, with your own value. No spaces, no quotes:

```text
CLOUDINARY_CLOUD_NAME=<your cloud name>
CLOUDINARY_API_KEY=<your api key>
CLOUDINARY_API_SECRET=<your api secret>
```

Save the file.

### 10.3 Check that Cloudinary accepts them

```bash
cd backend
```

```bash
npm run check:photos
```

**Success looks like:** it prints `The cloud name, key and secret are accepted.`, then `Trying a real test upload of a 1 pixel picture...`, then `Cloudinary stored the test picture (...). Photo upload is ready.` It also names the **last four characters of the key** it is using, so you can check it is the one you meant. That 1 pixel picture stays in your Media Library (folder `findit/items`); delete it there if you like. If it says `Cloudinary would NOT store a picture ... NOT ready` (the usual cause is the key's role, see 10.1), read the line above it, `Cloudinary refused the upload: ...`, which is Cloudinary's own reason. It then tries once more with no folder: `A picture WITHOUT a folder was stored` means the key is fine and only the folder is refused; `Refused without a folder too` means Cloudinary does not let this key upload at all. `missing permissions` means this key is not allowed to upload: in the dashboard (Settings, API Keys) use a key with upload permission, and update `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`. If it says it did not accept the settings, check each value against the dashboard (a missing or extra character is the usual cause). If it says it could not reach Cloudinary, check your internet connection.

### 10.4 Start the server and try a photo in the app

```bash
npm start
```

**Success looks like:** the line `Photo upload: on (Cloudinary cloud "your-cloud-name").` appears with the others. If it says `Photo upload: off`, the three lines are missing or in the wrong file.

Then, in the app on your phone: **Report** → **I lost something** → under **Photos**, tap **Take photo** (allow the camera when asked) → the picture appears as a small square → fill in the rest and **Submit report**. **Success looks like:** the photo is shown at the top of the report, and a small copy shows on the report's card in the list and in Search. On a second phone, search for the item: the photo is there too.

**If the app says `Could not reach the server` only when you add a photo** (login and search work), and the backend window shows **no** `uploads/images` line, the phone never sent the photo. That was a real bug in the first version of Stage 9 (Expo SDK 58 refuses the old way of attaching a phone file; see [DECISIONS.md](DECISIONS.md) D-050). It is fixed in the code from 2026-12-05: run `git pull`, then `npm ci` in `mobile-app` (it adds `expo-file-system`), then `npx expo start --clear`.

**If something goes wrong:** `Photo upload is not set up on this server` in the app means the server was started without the three lines (restart it after saving the file). `The photo could not be saved` means the photo reached the server but could not be stored: **read the backend window**. A line `Cloudinary refused the upload: ...` gives Cloudinary's own reason (for example `Invalid Signature` or `Invalid api_key` means a wrong key or secret in `.env`; run `npm run check:photos`). A line `Could not reach Cloudinary: ...` means the laptop could not get to Cloudinary (`ENOTFOUND` or `EAI_AGAIN` = no internet or DNS, `ETIMEDOUT` or `TimeoutError` = too slow, `ECONNREFUSED` or `ECONNRESET` = something blocked it).

---

## Part 11. Run the admin dashboard (Stage 12)

> **Verification status:** the dashboard ran in a real browser (headless Chromium) against the real backend and a real throwaway MongoDB in the container, and its 53 tests pass there (including the Claims page). You reported that it works on your laptop (2026-12-05, no more detail), so **each page, and the new Claims page in particular, still needs a look on your laptop**: label what you have not seen yourself as "needs your laptop".

The dashboard is a small website for administrators. It does **not** use your phone. It runs in a browser on your laptop and talks to the same backend as the app.

### 11.1 What you need first

- The backend must be running (Part 3: `npm start` inside `backend`, and wait for `FINDIT API is running`).
- You need an administrator account. You made one in Part 4. Use the email and password you chose there.
- In `backend/.env`, the line `CORS_ORIGINS=http://localhost:5173` must be there (it is in `.env.example`). It tells the backend that the dashboard is allowed to talk to it. **If you add or change it, stop the backend (Ctrl+C) and start it again.**

### 11.2 Install and start

Open a **second** terminal (leave the backend running in the first). Go to the dashboard folder:

```powershell
cd C:\Users\User\Downloads\FINDIT\FINDIT\admin-dashboard
```

Install what it needs (use `npm ci`, not `npm install`):

```powershell
npm ci
```

Start it:

```powershell
npm run dev
```

**Success looks like:** a line `Local: http://localhost:5173/`. Open that address in Chrome or Edge.

### 11.3 Try it

1. **Sign in** with your administrator email and password. **Success looks like:** the Overview opens with four numbers, two charts and the newest reports. (A normal user's login is refused with "This account is not an administrator".)
2. **Reports:** you see every report, including closed ones. Click a title to see everything about it, including the private details and the reporter's contact details (only administrators see those). Press **Close**, write a reason, confirm. **Success looks like:** the status becomes Closed and the button becomes **Reopen**. On the phone app, that report is now gone from the search; **Reopen** brings it back.
3. **Users:** you see every account. Press **Suspend** on a test account and confirm. **Success looks like:** that person is signed out on their next action in the app and cannot log in until you press **Reactivate**. Your own row has no buttons.
4. **Claims:** the page opens on the claims that are **waiting**. Press **Review** on one. **Success looks like:** a side panel with what the claimant wrote and their private proof **next to** what the finder recorded privately, both people's contact details, and a warning if other people are waiting on the same item. Press **Approve claim**, write a note such as `Collect it from the Security Office, 9am to 4pm`, confirm. The item becomes **Approved for return**, and the claimant's phone shows **Approved** with your note (**Reject claim** needs a reason). The Overview has a **Claims waiting** card that counts them.

To run the dashboard's own tests (no database needed):

```powershell
npm test
```

**Success looks like:** `Tests  53 passed (53)`.

### 11.4 If something goes wrong

| What you see | What it means and what to do |
|---|---|
| `Could not reach the server. Check that the backend is running.` | The backend is not running, or is not on port 4000. Start it (Part 3). If you changed `PORT` in `backend/.env`, create `admin-dashboard/.env` with `VITE_API_URL=http://localhost:YOUR_PORT/api/v1` and restart `npm run dev` |
| The same message, and the browser's console (F12) mentions **CORS** | `CORS_ORIGINS` in `backend/.env` is missing or wrong. It must be exactly `http://localhost:5173`. Restart the backend after fixing it |
| `Port 5173 is already in use` | Another copy of the dashboard is running. Close that terminal. The dashboard refuses to move to another port, because the backend only allows 5173 |
| `Incorrect email or password.` | Use the administrator email and password from Part 4 (`npm run seed:admin`) |
| `This account is not an administrator` | That account is a normal user. Make an administrator with `npm run seed:admin` (Part 4; add `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` and `SEED_ADMIN_NAME` to `backend/.env` first, then delete the password line) and sign in with that |
| `The server took too long to answer. Please try again.` | The backend is running but cannot reach the database. **Read the backend window.** `getaddrinfo ENOTFOUND ...mongodb.net` means the laptop had no internet or DNS at that moment. `SSL alert ... tlsv1 alert internal error` means Atlas hung up, usually because the laptop's current IP address is not on Atlas's allowed list (it changes whenever you switch between Wi-Fi and a hotspot). Fix: in Atlas, Network Access, **Allow access from anywhere** and wait until it is Active; stay on one network; stop the backend (Ctrl+C) and `npm start` again; `npm run check:db` should say `SUCCESS`. Found on the owner's laptop on 2026-12-05. `GET /api/v1/health 200` does not prove the database is reachable: check that it says `"database":"connected"` |
| You are suddenly back at the sign-in form | Your login expired, or an administrator suspended the account. Sign in again |

---

## Part 12. Demo day: from nothing to presenting

> **Verification status:** the `seed:demo` command was run against a real throwaway MongoDB in the container (add, add again, log in, search, remove). **Everything that needs your laptop, your phones and a network is untried**: the firewall rule, the hotspot, Cloudinary photos and the full two-phone run. Do the whole of 12.1 to 12.6 **at least once the day before**, not for the first time in front of an audience.

### 12.1 Update the code (once)

In PowerShell, from the project folder:

```powershell
cd C:\Users\User\Downloads\FINDIT\FINDIT
git pull
```

Then, in each of the three folders, run `npm ci` (use `npm ci`, not `npm install`). Each takes a few minutes the first time:

```powershell
cd backend
npm ci
```

```powershell
cd ..\mobile-app
npm ci
```

```powershell
cd ..\admin-dashboard
npm ci
```

### 12.2 Check your settings (never paste them anywhere)

Open `backend\.env` in VS Code. These labels must each appear **once**, with a real value (no `<` or `>` left in): `MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGINS=http://localhost:5173`, and the three `CLOUDINARY_` lines (Part 10). In **Atlas, Network Access**, choose **Allow access from anywhere** while you present, because the network at the venue is not your home one (Part 3.9). Turn it back off afterwards.

From `backend`:

```powershell
cd ..\backend
npm run check:db
```

```powershell
npm run check:photos
```

**Success looks like:** `check:db` says it connected, and `check:photos` ends with `Photo upload is ready.` (it now sends a real test picture)

### 12.3 Add the example reports

```powershell
npm run seed:demo
```

**Success looks like:** `Added 2 demo account(s) and 10 example report(s).` and a **password shown once**. Write it down. You can log in to the app as `demo.one@demo.findit.test` or `demo.two@demo.findit.test` with it, and your own accounts work as normal. Running the command again adds nothing and keeps the same password.

### 12.4 Choose the network (this is what usually goes wrong)

The phones must reach **the laptop** (port 8081 for the app's code and port 4000 for the data), and the laptop must reach the internet (Atlas and Cloudinary). Campus and venue Wi-Fi often stops devices talking to each other. The safest choice:

1. Turn on the **hotspot on one phone** (the presenter's).
2. Connect the **laptop** and the **second phone** to that hotspot.

Then let Windows accept the phones. In PowerShell **opened as administrator**, once:

```powershell
New-NetFirewallRule -DisplayName "FINDIT demo" -Direction Inbound -Protocol TCP -LocalPort 4000,8081 -Action Allow -Profile Any
```

(Use this only on a network you trust, and remove it afterwards: `Remove-NetFirewallRule -DisplayName "FINDIT demo"`.)

### 12.5 Start everything

Three terminals. First the backend (inside `backend`):

```powershell
npm start
```

**Success looks like:** `FINDIT API is running`, `Photo upload: on`, and one or more lines such as `http://10.222.95.3:4000/api/v1/health   (Wi-Fi)`. **Use the address that belongs to the hotspot network.**

**While you test, watch this window.** From this version the backend prints one line for every request the phone sends, for example `POST /api/v1/uploads/images 201 842ms`. A line means the request reached the laptop; the number is the result (`2xx` worked, `4xx` was refused, `5xx` a server problem). `CONNECTION DROPPED before a reply` means the phone gave up or the network broke while the laptop was still waiting. **No line at all** means the request never arrived. It never prints passwords, tokens or search words.

**Before opening Expo,** on **each phone** open Chrome and type that address. **Success looks like:** `"status":"ok"` and `"database":"connected"`. If it does not load, it is the network or the firewall (12.4), not the app. If it loads but the database is not connected, it is Atlas Network Access (12.2).

Then Expo (inside `mobile-app`):

```powershell
npx expo start --clear
```

Scan the QR code with Expo Go on both phones. The dashboard (inside `admin-dashboard`):

```powershell
npm run dev
```

Open `http://localhost:5173` on the laptop and sign in with your administrator account (Part 11).

### 12.6 The demonstration (about six minutes)

1. **Phone A (the finder):** log in. **I found something**, pick a category and a colour, choose the campus place, **Take photo**, add details only the owner would know (for example "a sticker inside the lid"), **Submit report**.
2. **Phone B (the loser):** log in as **someone else**. Open **Search**, type what you are looking for (for example `keys`), and show that the report appears with its photo and place. Open it: the private details are **not** shown to this person.
3. **Phone B claims it:** tap **This is mine**. Fill **Why is this yours?** and **Private proof** (the sticker inside the lid), then **Send claim**. **Success looks like:** "Claim sent". Tap **See my claims** (or Profile, **My claims**): the claim says **Waiting for review**. Say that the finder never sees this proof; only an administrator does.
4. **Laptop:** open the dashboard. **Overview** shows **Claims waiting** and the charts. Open **Claims**, press **Review**: the claimant's proof is beside what the finder privately recorded, so the administrator can compare them. Press **Approve claim** and write the pickup note (for example "Collect it from the Security Office, 9am to 4pm").
5. **Phone B:** open **My claims** and pull down to refresh. **Success looks like:** the claim now says **Approved**, with the note. On the item itself, search shows it is approved for return.
6. **Laptop, to finish:** **Reports** shows that only the administrator sees private details and the reporter's contact. **Users**: suspend a test account; on that person's phone the next action signs them out; **Reactivate** it.

**Without two phones:** log in to the phone as `demo.one@demo.findit.test` and claim one of `demo.two`'s found reports (the keys, the calculator, the bottle, the hoodie or the backpack). You cannot claim your own found report: the server refuses it, and that is worth saying out loud.

**Be honest about what is not built yet:** automatic matching, notifications (nothing buzzes when a claim is decided, you pull down to refresh), and the handover step after approval (an administrator marks the item returned later). Claiming is a small first version: one claim at a time per item, an administrator decides, and the claimant can withdraw while it waits. Do not present the unbuilt parts as working.

### 12.7 Your safety net

- The evening before, **record your phone screen** (the phone's built-in screen recorder) while you do 12.6 once. If the network fails on the day, play the recording and show the dashboard.
- Take **screenshots** of the Overview, the Reports list, the Claims page (with a claim open), the app's search and the app's **My claims** screen showing Approved.
- Charge both phones and the laptop, and bring the charger.
- If the app shows `The server took too long to answer`, do **not** restart everything: run the Chrome address check from 12.5 on that phone first. It tells you in ten seconds whether the problem is the network, the firewall or the database.

### 12.8 Afterwards

```powershell
npm run seed:demo -- --remove
```

This deletes the two demo accounts, their ten reports **and any claims made by those accounts or on those reports**. It does not delete anyone else's accounts or reports. (If a real report was waiting only on a demo account's claim, it becomes open again.) Then remove the firewall rule (12.4), turn Atlas Network Access back to your own address, and delete the `SEED_ADMIN_PASSWORD` line from `backend\.env` if it is still there.

---

## Future parts (headings only; nothing written yet)

| Part | Written in |
|---|---|
| 13. Troubleshooting guide | Grows throughout; finalised in Stage 19 |
