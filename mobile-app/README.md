# FINDIT mobile app

React Native + **Expo SDK 58** (JavaScript), opened on an Android phone with **Expo Go**. It is the phone side of FINDIT: *Find. Report. Reclaim.*

> **Status (Stage 8):** Welcome, Login, Register, Home, Search, Report details, Report (lost and found), Edit report, My reports, Profile, Edit profile and Change password screens, talking to the **real FINDIT server**. Built and tested in the cloud; not yet tried on a phone against the real server. See [documentation/IMPLEMENTATION_STATUS.md](../documentation/IMPLEMENTATION_STATUS.md).

## Run it

You need Node 22 or 24, and Expo Go on an Android phone, on the same Wi-Fi as the laptop, **and the backend running** (`npm start` in `backend/`). Step by step: [documentation/SETUP_GUIDE.md](../documentation/SETUP_GUIDE.md) Parts 8 and 9.

| Command | What it does |
|---|---|
| `npm ci` | Install the libraries exactly as recorded in `package-lock.json` (use this, not `npm install`) |
| `npx expo start` | Start the app server and show a QR code for Expo Go |
| `npm test` | Run the automated tests (387), against a pretend server. No phone or real server needed |
| `npm run test:live` | Run the app's API code against a REAL backend (set `FINDIT_LIVE_API`, for example `http://localhost:4000/api/v1`). Creates fake accounts and reports in that database |

## Folder map

```text
App.js                 Entry point: providers + navigation
src/
├── theme/             Colours, spacing, type, status colours (FINDIT's design tokens)
├── components/        Button, TextField, SelectField, ChoiceChips, DateField, SwitchRow, ReportForm, ItemCard, StatusBadge, Chip, Notice, Logo, Screen, StateViews
├── screens/           One file per screen
├── navigation/        RootNavigator, AuthStack, AppStack, MainTabs
├── context/           AuthContext (who is logged in)
├── hooks/             useOptions (the server's lists of places etc.), useReportForm
├── api/               The client (token, timeout, readable errors), the server address, secure token storage, and the API files
└── utils/             validation, format, labels, place
tests/                 Jest tests (jest-expo + Testing Library); fakes/ is the pretend server; live/ runs against a real backend
```

## Rules for working here

- **No secret ever goes in the app.** Everything in it can be read by anyone who has the app. The server address comes from `EXPO_PUBLIC_API_URL` (optional; see `.env.example`), which is public by design. The login token is kept only in the phone's secure storage.
- **Only libraries that work in Expo Go.** Anything needing a custom native build needs explicit approval first.
- **Place names are never typed into the app.** They come from the server's list (`GET /meta/options`); the app shows them with `placeText`.
- **Add libraries with the SDK's own versions** (see `node_modules/expo/bundledNativeModules.json`), not whatever is newest.
- Tests that compare the app with the backend (password rules, labels, place names, report fields) read `../backend`, so run `npm ci` in `backend/` too. They are skipped with a warning if it is missing.
