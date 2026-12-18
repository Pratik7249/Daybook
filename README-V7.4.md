# Daybook v7.4 upgrade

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
