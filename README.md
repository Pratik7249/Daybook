# Daybook v7 — Next.js migration and Firebase starter

This package preserves the Version 5 dashboard, local CRM, notes, fitness, learning, custom databases, personal Jira, light/dark/system themes and responsive layouts. The UI is the existing classic JavaScript application hosted in a Next.js App Router static export; it is not yet rewritten into individual React components. `public/preview.html` is the updated standalone local demo. The Next.js root includes cloud account controls.

## Local development (Node 22 LTS recommended)

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open http://localhost:3000. Without Firebase settings, the original demo works with browser-local sample data. You can also open `public/preview.html` directly. Use the sidebar Export my data button to keep a JSON backup before connecting an account. The preview is a separate storage origin; it will not automatically transfer into the deployed app.

## Firebase connection (Spark plan)

1. Open https://console.firebase.google.com/, create a project or use a dedicated existing project. Stay on Spark. Do not enable billing for this initial setup. Analytics is optional.
2. Project overview → Add app → Web (`</>`) → register `daybook-crm`. Copy only the web SDK configuration, not a service-account key. Project settings → General → Your apps also shows it.
3. Authentication → Sign-in method → Google → Enable. Select the required support email. In Authentication → Settings → Authorized domains, add `localhost` and later the actual deployed hostname (no scheme or path).
4. Firestore Database → Create database → Standard edition → Production mode. Choose a region appropriate to you; Mumbai (`asia-south1`) if available for the chosen edition and desired latency. Region cannot be changed in place; review before creation.
5. Edit **firestore.rules** and replace `REPLACE_WITH_YOUR_GOOGLE_EMAIL` with your exact Google sign-in email. It must remain inside the single quotes. This owner-only rule intentionally rejects all access until configured. Deploy the rules with Firebase CLI (below), or paste the rules in the Firebase Console → Firestore Database → Rules → Publish. Do not use public/test-mode rules. If using an existing shared Firebase project, merge these rules with its existing rules instead of overwriting unrelated permissions.
6. Fill `.env.local` from `.env.example`: `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`. These are browser configuration identifiers, not private credentials. Never put a service account private key into this app.
7. Restart `npm run dev`. Click Sign in in the sidebar, then Continue with Google. The first authorized login starts with empty workspaces; sample/local data is NOT uploaded. Add a note or issue and wait for `Cloud synced · revision 1` (or a later revision). Check Firestore at `daybookUsers/{uid}/snapshots/main`.
8. Open the app on a second browser/device using the same Google account. Check that the note is present and that changes sync. If a remote revision arrives while you edit a record, the sidebar asks you to Load cloud copy rather than overwriting your editor. Export any unsynced work first. `Sync now` retries failed uploads; `Load cloud copy` reloads the server state.

### Rules / indexes via CLI (use a dedicated project)

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID
```

The provided index config exempts the large JSON payload from indexing. Do not blindly overwrite existing rules/indexes on a shared project. Check that unauthorized accounts receive permission-denied and cannot read another UID's document.

## Free static deployment on Cloudflare Pages

1. Push the project to a private GitHub repo (do not commit `.env.local`).
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git; choose your repository. For an independent repo use its root directory. Use the Next.js (Static HTML Export) preset, or build command `npm run build` and output directory `out`. Set `NODE_VERSION=22` if needed.
3. Add the same four `NEXT_PUBLIC_FIREBASE_*` variables and optional two `NEXT_PUBLIC_DAYBOOK_*` alias variables in Pages build environment settings. Static exports embed these at build time. Deploy and add your actual `*.pages.dev` hostname to Firebase Authorized domains. If you use a custom domain, add that too.
4. Open the deployed website on laptop and mobile. Sign in to the same Google account. Confirm two-device sync and an unauthorized sign-in denial. Install Daybook from the sidebar or browser menu after deploying over HTTPS.

You can also build locally and upload the `out/` directory via Pages Direct Upload:

```bash
npm run build
npx wrangler pages deploy out --project-name YOUR_PAGES_PROJECT
```

Cloudflare Pages and Firebase Spark can run within their free quotas. Custom domains and exceeding applicable free limits can incur costs or require a plan upgrade.

## Sync model and limitations

- Private MVP: all workspace data for a signed-in account is stored in one document. The snapshot string is capped at 800,000 UTF-8 bytes (Firestore documents have a 1 MiB limit). Writes are debounced, and transactions compare revisions to avoid silently overwriting newer remote data. Same-account devices can receive changes while idle; concurrent edit conflicts require manual resolution. Local demo state stays separate. Theme preference is device-local.
- Cloud sync currently requires connectivity. Pending cloud changes are in the open tab, not a durable offline outbox; export before closing if not synced. There is a browser unload warning, which may not work on mobile. Do not treat it as a backup. Export JSON regularly. Automatic migration/import of existing demo data is not included.
- Only your verified configured Google account can read/write its document. Workspaces are logical divisions within that account, not shareable multi-user security boundaries. Sign-in is not a paywall: other users may sign into Firebase Auth but the rules deny their data access.
- Portfolio enquiry ingestion, live technology news, visitor analytics, collaborative workspaces, offline private-record editing, and actual cross-device Firebase testing are not yet completed. Next production step: normalized workspace/record collections, owner/member rules, per-record sync and a secure Worker for both portfolios. Never let public forms write to the personal snapshot directly.
- Validation: classic JavaScript syntax checked; five snapshot/revision tests passed with `npm test`; extracted UI and bridge tested in Chromium (notes, issues, theme, empty account state, mobile width). npm registry DNS was unavailable during packaging, so the Next build and Firebase SDK runtime were not executed. No Firebase project or deployment has been created on your behalf.

## References
- https://firebase.google.com/docs/web/setup
- https://firebase.google.com/docs/auth/web/google-signin
- https://firebase.google.com/docs/firestore/quickstart
- https://firebase.google.com/docs/firestore/security/get-started
- https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/

## V6 UI consistency update
Custom themed dropdowns are applied to single-select controls across the application, including dynamically rendered forms. Theme, workspace, Jira filters, form submission, keyboard navigation and mobile menu dismissal were tested in Chromium using simulated local storage. Native date pickers and confirmation prompts remain browser-managed. No new npm dependencies or Firebase configuration changes. The full Next.js production build and live Firebase sync are not verified in this environment.

## V7 — User ID/password login

1. Firebase Console → Authentication → Sign-in method → Email/Password → Enable (Google stays enabled).
2. Optional: set `NEXT_PUBLIC_DAYBOOK_USER_ID=pratik` and `NEXT_PUBLIC_DAYBOOK_LOGIN_EMAIL=` followed by the exact verified Google account email in `.env.local`. Restart the dev server/rebuild for deployment. These two browser variables are public; if you prefer not to expose the email as a login alias, leave them blank and sign in using email/password instead. Do not put your password in an environment variable.
3. Sign in to your existing account using Google. Select **Set password** in the sidebar, enter a strong unique password (at least 6 characters), and submit. This links the password provider to the existing Firebase UID; it does not create a new account. If Firebase requires recent authentication, sign out and sign in with Google again.
4. Sign out, then sign in with the chosen user ID or email and your password. Verify that the same notes, tasks and workspaces appear. **Forgot password** sends a Firebase reset email to the mapped address. There is no public sign-up form. Keep the existing owner-only Firestore rules (and your configured owner email) unchanged. Never replace your rules with a public test rule.
5. No new npm dependency or database migration is required. The password is passed only to Firebase Auth, not stored in Daybook's database or browser storage. Firebase SDK maintains its normal login session. The UI is not a hard gate for public sample data: unauthorized users cannot access cloud records, but can use the local demo.

## V7 — Reminders

- In the header, click the bell or choose Reminders in the sidebar. Create a reminder with a future date, IST time (e.g. 17:00), and Once or Daily repeat. Reminders belong to the current workspace and are included in the existing cloud snapshot when signed in.
- Enable notifications separately on each browser/device; HTTPS or localhost and supported browser permissions are required. Enable sound separately in each open tab (user interaction unlocks audio). Test alarm shows a sample in-app notice and requests an OS notification if allowed. OS notification text intentionally excludes private task titles.
- The running page checks for due reminders every 15 seconds and on focus/visibility changes. A due occurrence is marked locally per account/browser; it may alert separately on each device. Browser throttling, sleeping devices, background restrictions and permission settings can delay or prevent delivery. The app catches up on the latest eligible missed occurrence within 24 hours. It is not a native alarm clock.
- The .ics button exports a calendar event with an alarm and daily recurrence if chosen. Import it into a calendar and enable that calendar's notifications; this is independent of Daybook and can notify when Daybook is closed, subject to calendar settings.
- `public/daybook-reminders-sw.js` displays notifications requested by a running tab. It does **not** schedule or receive push messages. For closed-app delivery implement a Cloudflare Worker cron scheduler plus authenticated FCM/Web Push subscription registration, server-side reminder records, per-occurrence delivery deduplication and device permission management. Do not claim guaranteed exact-time delivery.

V7 validation: five existing snapshot tests passed; classic browser script parsed; Chromium preview tests passed for login UI (not real authentication), IST conversion, daily schedules, pause/resume, calendar export, in-app due alert/deduplication, local persistence, workspace separation and mobile form width. Live Firebase authentication, native notification delivery, cloud sync and Next.js production build require local/deployed testing.

### Password minimum (V7.1)
Daybook accepts passwords of at least 6 characters when linking the password provider. Firebase Authentication must also allow a 6-character minimum in its password policy; any additional Firebase requirements still apply. A longer unique password is recommended. No environment or Firestore changes are needed.

## V7.2 — Post-login recovery
If the initial Firestore read fails, the sidebar and mobile navigation remain usable, and the main view is read-only until access is restored. A visible recovery panel shows the error, offers retry (refreshes the auth token), email verification for unverified accounts, and sign-out. A 12-second initial-read deadline prevents an indefinite loading lock. No security rules are loosened. Check the exact verified email in published Firestore rules, then retry. Existing saved cloud records are not overwritten during recovery.

## V7.3 — Installable PWA
- Keep your existing `.env.local` and published Firestore rules. No new dependencies, database migration or Firebase settings are required for this PWA update.
- Stop the development server and run `npm run build` followed by `npm run preview` (or `npx serve out -l 3000`). Use localhost for desktop tests. Deploy **out/** to Cloudflare Pages, build command **npm run build** (not bare next build), output **out**, Node 22. On a phone, use the deployed HTTPS URL; a laptop's plain HTTP LAN IP is not sufficient.
- The sidebar Install Daybook opens a themed installation panel. Chrome/Edge can offer an install prompt; on iOS use Safari Share → Add to Home Screen. Login on each device using the same account. Add the deployed hostname to Firebase Auth authorized domains.
- Production build generates a versioned cache of exported static public assets and the root app shell. No Firebase calls, credentials, private records, arbitrary URLs or third-party fonts are cached by the worker. The dev worker handles notifications but deliberately does not cache Next dev assets. Test with the production export. Offline means the shell loads; cloud login/read/write still requires connectivity and local unsynced cloud edits are not durable. Do not clear browser data to update the app if you have unsynced work.
- Updates are installed in the background and activate when old tabs close, or explicitly via Apply app update after saving/exporting pending changes. The existing reminder service worker URL/scope is reused. Closed-app alarms still need background push scheduling.
- Install works only when the browser supports it; permission and platform UI vary. This app is not a native APK.

## V7.4 — Live freelance website enquiries

The portfolio Worker already creates Firestore documents in `portfolio_leads`.
Daybook now listens for the 100 newest records after your existing private
workspace is successfully loaded. No second Firebase project, D1 database,
additional secrets, or portfolio deployment is needed.

### Required one-time Firestore rules merge

1. Open Firebase Console → project `daybook-a8138` → Firestore Database → Rules.
2. Keep your current rules, especially your actual verified owner's email and
   the `daybookUsers/{uid}/snapshots/main` revision checks.
3. If your existing `owner(uid)` helper is the original Daybook helper (it
   checks authentication, exact configured email and email verification), add
   the following inside `match /databases/{database}/documents`, before the
   existing recursive deny-all. See FIRESTORE-RULES-PATCH.txt.

```
    match /portfolio_leads/{leadId} {
      allow get: if request.auth != null && owner(request.auth.uid);
      allow list: if request.auth != null && owner(request.auth.uid) && request.query.limit <= 100;
      allow create, update, delete: if false;
    }
```

The full bundled firestore.rules is a **template** with an owner email
placeholder; do not replace your working deployed rules with it unchanged.
If your live owner helper differs, confirm it still restricts access to only
your verified account; do not grant access to every signed-in user. Publish.
The existing Worker uses IAM, not client rules, for its writes and needs no
changes. Keep rate-limit documents and all other unauthorized data denied.

### Deploy the Daybook patch only

Keep the existing Daybook directory, Firebase environment (.env / .env.local),
and its existing working wrangler.jsonc. Back up/export any unsynced changes.
Extract the patch into the Daybook project root, overwriting the included
source files. Do not extract it into the freelance portfolio. No old source
files need deleting, and no new dependency was added. The patch does not
overwrite your local rules template, package scripts, lockfile or Wrangler config. If using the full
source ZIP rather than the patch, copy the same environment and existing
wrangler config into the fresh folder. The full source contains no credentials.

```powershell
npm install
npm test
npm run build
npx wrangler deploy --config wrangler.jsonc
```

Verify that the Worker name is the existing Daybook name before deploying.
If your installed PWA is still serving the old version, save/export any pending
edits, close other Daybook tabs, and choose App update available → Apply app
update (or close all tabs/apps then reopen). The PWA shell cache is versioned by
build output. Do not clear browser data to force an update.

### Verify

- Sign into Daybook using the same verified owner account as before.
- Open **Portfolio analytics**. It should show Live · Firestore with your
  existing submitted enquiries, newest first. Analytics counts reflect the
  latest loaded records (up to 100), not lifetime traffic or unique visitors.
- Alternatively open **Enquiries** in the Freelancing workspace. The live
  website inbox appears above the existing CRM list.
- Expand Project requirements. The original name, email, phone, service and
  submission time (IST) appear. A new enquiry should be displayed automatically.
- Click Add to pipeline to create a New lead in Freelancing with deterministic
  ID portfolio-<original Firestore document ID>. This is a deliberate explicit
  import so website submissions never overwrite existing CRM records. The
  private snapshot is synced by the existing Daybook revision mechanism;
  wait for Cloud synced before closing. Use Open in CRM to view and manage the
  imported lead. Repeated imports are prevented across workspaces by its
  source ID. If an imported CRM record is separately removed, the original
  website enquiry remains read-only and can be imported again.
- Existing portfolio records are never edited/deleted by Daybook. Incoming
  data stays in memory until explicitly imported, clears on sign-out or cache-only
  events, and isn't persisted by the PWA shell cache. If rules deny access,
  the app shows Access denied without exposing data or disrupting other modules.
- Visitor analytics, career portfolio traffic, and background push notifications
  are not collected/implemented in this update.

### Verification in the authoring environment

The production Next.js export and PWA shell generation passed. All 16 automated tests passed. The automated tests cover Firestore normalization, real inbox renderer logic
with a simulated DOM, owner-only rules shape, cache/sign-out clearing,
duplicate-safe import and existing PWA/snapshot behavior. Live Firestore
authorization, browser rendering, and actual deployment require your project
and authenticated account. The separate HTML preview uses clearly labeled
sample enquiries only.
