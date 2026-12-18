# TruckLedger

An offline-first, installable iPhone web app for tracking work kilometres, personal kilometres, client-specific billing, vehicle operating costs and attached receipts. This is a static app: no server or account is required to store data.

## Features in v0.1

- Start a **work** trip with just the morning odometer, then finish it using the evening reading. Record date, destination/jobsite, task, hours worked and optional vehicle hours.
- Log **personal** trips with starting and ending odometer and destination.
- Set up unlimited clients with vehicle billing **per km**, **per truck hour**, **both**, or **neither**. Labour hourly charges are independent; fuel surcharges can be a **percentage of truck charges**, **per actual km**, **flat per trip**, or none.
- Each work trip has toggles for which charges are allowed; saved trip rates are snapshots so company price changes do not recalculate history.
- Record fuel, maintenance, repairs, tires, insurance, registration and other costs, optionally with a camera image or PDF receipt (max 20 MB each).
- Dashboard distinguishes **vehicle revenue**, **labour billings**, **all vehicle costs**, work/personal distance and vehicle net. Date filter: month/year/all time.
- ZIP backup contains JSON data and actual receipt files. Audit ZIP includes the same restore-ready data plus CSV tables, including a local create/edit/delete history. Both can be restored in the app.
- All records, receipts and edit-history events live in IndexedDB on the device. Assets can be cached with a service worker for offline use.

## Install on an iPhone (after publishing)

1. Open the published HTTPS link in **Safari**.
2. Tap Safari's **Share** icon, then **Add to Home Screen**.
3. Open **TruckLedger from the new Home Screen icon** and make one test entry. Keep using the same installed copy for data consistency.
4. Go to **Data → Export full backup**, save the resulting ZIP to **Files / iCloud Drive**, and verify the file exists.

**Important:** Do not use the `index.html` file opened directly from iPhone Files or the ChatGPT file preview as the production app. Those previews can block JavaScript, IndexedDB and service workers. The installed app needs to be served from HTTPS. Safari and a Home Screen app may have separate website storage; enter your ongoing records in the Home Screen app once installed.

## Deploy on GitHub Pages

The app is plain static HTML, JS and CSS, and uses only relative URLs. You can deploy from the repository root.

1. Create a new **public** repository named `km_tracker` under your GitHub account, initializing it with a README so the `main` branch exists.
2. Upload these project files to the repository root (or let the GitHub connector commit them).
3. Under **Settings → Pages**, choose **Deploy from a branch**, select `GrimBlade` and `/(root)`, and save.
4. Open `https://16-bitz-studios.github.io/km_tracker/` in Safari and use the install steps above.

The code being public does **not** publish client names, receipt photos or mileage data because those records live locally in your browser, not in GitHub. Do not commit backup ZIPs or real receipt files to the repository.

## Backup and export

- **Export full backup:** `TruckLedger_backup_YYYY-MM-DD.zip` — JSON records, edit history, receipts.
- **Export audit package:** `TruckLedger_audit_YYYY-MM-DD.zip` — all of the above plus `work_trips.csv`, `personal_trips.csv`, `vehicle_expenses.csv`, `clients.csv`, `change_history.csv`.
- **Restore:** Data & backup → Choose backup ZIP → Restore selected backup. This **replaces** current local data after explicit confirmation. Back up existing records first.

The ZIPs intentionally use the standard uncompressed ZIP format (`STORE`) to allow a small dependency-free restore implementation on iPhone. Receipts are capped at 20 MB apiece; total export size grows with receipt volume. Very large backups may exceed available iPhone memory.

## Calculations

- Work km = end odometer − start odometer, when the trip is complete.
- Vehicle revenue = (work km × eligible client km rate) + (eligible truck hours × truck hourly rate) + applicable fuel surcharge.
- Labour billings = eligible hours worked × client labour hourly rate (**separate from truck revenue**).
- Client total = vehicle revenue + labour billings.
- Truck net (dashboard) = **vehicle revenue − all vehicle expenses**, including expenses incurred during personal driving. This is not an allocated business-only net, accounting income statement or tax filing calculation.
- Fuel surcharge percentage is applied to billed **vehicle** charges only, not labour. Per-km fuel surcharge is based on actual recorded work kilometres; it may apply to hourly-only clients if enabled.
- These figures exclude GST/PST and are planning/audit aids, not issued invoices.

## Optional Google Drive backups (v0.2 integration)

- **Data → Google Drive cloud backup** includes Link Google Account, Reconnect, Unlink, Back up to Google Drive, Find backups, and Restore selected backup.
- Each person authorizes their own Google account. The app uses the narrow, non-sensitive `drive.appdata` scope so it can only store or access its own private backup files in that user's hidden Google Drive application data folder. It also requests email permission to show which account is connected and prevent accidentally switching accounts on a device.
- The first deployment requires the app developer to create a Google Cloud project, enable **Google Drive API**, set up an OAuth consent screen (**External**, with test users added while in Testing), and create an OAuth 2.0 **Web application** client with the Authorized JavaScript origin `https://16-bitz-studios.github.io`. Set `GOOGLE_CLIENT_ID` (a public identifier, never a client secret) in `cloud.js`.
- Until a valid Client ID is configured, the cloud section displays **SETUP NEEDED** and remains inactive. This is intentional and does not affect local logging or ZIP exports.
- The access token is held in memory only; the associated email is saved locally for convenience. Reconnect each browser session to authorize Google operations. On iOS, if Google popup authorization is blocked from a Home Screen app, open the same website in Safari (note Safari and installed PWA may not share the same local records).
- This is **manual cloud backup and restore**, **not live sync**. Cloud restore explicitly replaces current local records with a confirmation prompt. Cloud files are not directly visible in regular Google Drive browsing; keep manual ZIP exports as independent backups.
- A shared phone/browser is not a separate local user profile. Separate users should use separate devices/browser storage until account-based local isolation is implemented.

## Privacy and limitations

- **Local only in v0.1:** No cloud sync, login, multi-device sync, server backup or receipt cloud storage. Clearing browser website data or deleting the installed app can erase records. Export backups regularly.
- The locally stored edit history helps explain changes; it is **not tamper-proof**. Formal compliance requirements vary by organization and tax jurisdiction.
- There is no GPS tracking or automatic trip detection; odometer records are entered manually.
- Each trip should represent a distinct odometer segment. The app does not yet automatically detect overlaps or unlogged mileage gaps.
- Any hosting domain change creates a new local storage namespace; export and restore when moving domains.
- iPhone Safari/installed PWA device testing is required before relying on this for production records.

## Files

- `index.html` — app shell and views
- `style.css` — mobile-first dark theme
- `app.js` — all local data, forms, rate calculations and ZIP import/export
- `manifest.webmanifest` — install metadata
- `sw.js` — optional offline caching (increment the cache name when shipping a frontend update)
- `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` — app icons

Version: **v0.1.0**. No npm install, build tool, paid service or Mac required to run once hosted.

### v0.3 — vehicle-only tracking

Labour-hour inputs, labour prices, labour billing, and labour dashboard totals were removed. Work trips still support optional billable **truck hours** and company-specific truck-hour prices. Existing legacy labour fields remain in saved records and JSON backups for audit history but are no longer billed, exported as regular CSV columns, or shown in the app. Historical vehicle-hour totals still fall back to old `hours` values if no truck-hours field existed, to avoid silently changing existing mileage/vehicle revenue.

### v0.4 — personal earnings and PDF audit

- The dashboard, client earnings, and trip previews show only the owner's share of truck charges (default **85%**), applied to kilometre charges, billable truck hours, and fuel surcharges.
- **Data & backup → Your share of client charges** can change this for new trips. Each trip snapshots the percentage; previously saved trips retain 85% unless their own snapshot says otherwise.
- **Audit export** is now a multi-page, searchable PDF containing work/personal trips, earnings, expenses, clients, receipt references and the local edit history. The backup ZIP remains for original receipt files and full restoration. Receipt binaries are not part of the PDF.

### v0.5 — hourly fuel surcharge

- Fuel surcharge choices now include **CAD per truck hour**, in addition to percentage, CAD per actual km and flat CAD per trip. Select it in a client's rate card or override the fuel surcharge for one trip.
- Hourly surcharge = entered truck hours × hourly surcharge rate, even when truck-hour base billing is disabled. The user's earnings percentage (85% by default) applies to the entire charge.
- Client summaries and the audit PDF show the owner's portion of hourly fuel surcharges. Existing trips keep their saved pricing selections.

### v0.6 — actual vs billed kilometres and iPhone keypad

- Work trips now have an optional **Billed kilometres** field alongside actual start/end odometer readings; leaving it empty uses actual driven distance, including for existing trips.
- Per-kilometre client charges use the billed distance, but **per actual km** fuel surcharges continue to use the odometer distance. The 85% earnings share is applied afterward as before.
- The dashboard shows actual work distance, charged distance, and the difference between billed and driven distance for trips where km billing is enabled. Trip previews, trip list and audit PDF include billed distance/difference as applicable.
- Odometer, billed kilometres and other numeric fields request the iPhone **decimal number keyboard** rather than the QWERTY keyboard.

### v0.7 — opening YTD totals and truck purchase investment

- Data & backup → **Opening YTD earnings** lets the user capture prior truck kilometre revenue, truck-hour revenue and fuel-surcharge revenue without creating fictional historical trips or mileage. Users choose whether input figures are client charge-out (apply their usual earnings %) or already their share (do not apply % twice). The opening is dated through a cutoff date and saved for a specific calendar year.
- This year / All time dashboard views add historical opening earnings to earnings from trips after the cutoff. This month shows tracked earnings only. Existing trips on or before the cutoff remain in the trip list and audit history, but their earnings are excluded from aggregate totals to avoid double counting. A clear badge marks those trips.
- **Vehicle details → Truck purchase price** records purchase cost once. The **Lifetime truck investment** dashboard shows all-time owner earnings, recorded vehicle expenses, operating profit, purchase price, net after purchase, purchase-cost recovery and investment ROI; monthly operating profit remains separate.
- The PDF audit includes categorized YTD opening earnings and the purchase cost/investment calculations. Openings and purchase price are stored in regular settings and included in the full restore ZIP and optional personal Google Drive backups. The app cannot reconstruct missing historical mileage, expenses or receipt evidence and does not incorporate resale value, taxes or financing principal as extra profit/loss assumptions.

### v0.8 — opening YTD amounts are already owner earnings

- **Opening YTD earnings** accepts only amounts that the vehicle owner has already earned (after the employer's percentage). It never applies 85% again to these entries; regular newly logged trips still use their own 85% or configured percentage.
- Previously saved YTD records that had been marked as `amount_mode: client` are also interpreted as already earned, without rewriting their original saved fields or history. Saving the opening balance again records it as `amount_mode: owner`; the audit report uses the corrected earnings basis.
- The combined lifetime investment view still subtracts logged expenses and the purchase price as separate calculations. Opening earnings are not automatically reduced for any historical costs that were never logged.

### v0.9 — Dashboard and Investment navigation

- **Overview** supports This week (Monday–Sunday), This month, This year, and All time. The opening YTD totals remain included only in year/all-time. Weekly entries are filtered by the phone's local calendar week.
- Overview now prioritizes the owner's earned revenue, recorded expenses and operating profit, with a breakdown of earnings by kilometres, vehicle hours and fuel surcharges. It shows actual, personal, billed and additional billed km, recent trips and client activity.
- Lifetime purchase recovery moved entirely off the Overview and into a sixth bottom-navigation **Invest** tab, which shows purchase cost, operating profit, net after purchase and investment return. Data remains the place to edit opening YTD and purchase price.
- All client records, earnings calculations, local backups and the PDF audit format are preserved.

### v1.0 — iPhone Home Screen keyboard compatibility

- On iPhones running TruckLedger from the Home Screen, work-trip, personal-trip, client and expense forms now open as normal in-page editors instead of native modal `<dialog>` popups. This avoids a potential iOS standalone web-app keyboard/focus problem. The Safari and desktop versions retain their native dialog layout.
- Numeric odometer, billed-distance and amount fields continue requesting the iPhone decimal keypad. No data is migrated, deleted or reset by this update.
- If an installed app has a system-level keyboard issue, opening the site in Safari can help diagnose it. **Do not delete the installed app without exporting its backup first**, because Safari and Home Screen app data may be separate.

### v1.1 — Google Drive connection verification

- Google OAuth account authentication alone is **not** treated as proof that Drive backups are operational. A connection is reported as successful only when listing the account's hidden Drive app-data files succeeds.
- If the Google Drive API is disabled for Google Cloud project `187913587103`, the app gives an actionable message to enable the API in the correct project. No cloud backup is claimed or uploaded on an API-disabled error.
- A failed Drive access check rolls back the tentative session token without altering on-device trips, receipts, opening YTD figures, or manual ZIP backups.

### v1.2 — premium micro-interactions, time-series and Today's view

- Overview includes **Today, Week, Month, Year, All** tabs. Today shows today's earnings and expenses; its trend chart provides a seven-day context.
- The lightweight **Activity trend** card has tappable Earned / Costs bars grouped by day (Today/Week), seven-day intervals (Month), calendar month (Year), or year (All). It uses only dated work trips and recorded expenses; YTD opening balances are kept in the main Year/All earnings totals, **never invented as historical dated chart bars**.
- Short native CSS animations grow the chart bars and earnings breakdown; key dashboard currency figures smoothly change between periods. Screen navigation uses a subtle ~165ms fade/slide and press feedback without third-party libraries.
- Apple's **Reduce Motion** preference disables animations. The existing iPhone Home Screen full-page editor, native number keypad, IndexedDB records, Google Drive backup, and offline support are unchanged.

### v1.2.1 — Startup recovery and mismatched-cache protection

- Fixed the startup regression `Can't find variable: MOTION` by making the optional motion and trend chart modules fail-safe. The app can render records and normal controls even if those optional JavaScript files are temporarily missing or stale.
- Refresh the application shell to v16, cache-bust the essential updated scripts, and prefer fresh HTML/JS/CSS while online with offline cache fallback. This reduces the chance that Safari or an installed iOS Home Screen app loads a mixture of old and new scripts.
- The generic startup error screen now distinguishes a real IndexedDB problem from an app-code loading issue and explicitly advises preserving local data; no storage cleanup or migration is involved.

### v1.3 — refined iPhone transitions and odometer entry

- Tab changes use very short directional entry transitions; repeatedly tapping the current tab scrolls to the top without rebuilding it. The bottom navigation has a subtle animated active indicator.
- iPhone Home Screen trip, client and cost forms still use the full-page editor rather than a modal. Entering start/end odometer values now updates an always-visible trip-distance panel, including a quiet valid/invalid state and a single short animation when an open trip becomes complete.
- Inputs respond with gentle focus colour/border changes without moving or refocusing the iOS keyboard. Save buttons provide a brief busy indicator while saving; the existing confirmation toast is visually refined. Other screens continue using lightweight transitions, without third-party libraries.
- All animations honour Reduced Motion, and animation modules remain optional so their absence cannot block the mileage database. No changes were made to the IndexedDB records, financial calculations, cloud backups or receipt data.

### v1.4 — Automatic personal kilometres from workday odometer gaps

- On by default **from the date the update first loads**. In **Data → Automatic personal kilometres**, users can disable it or change the starting date to backfill earlier workdays deliberately.
- After a completed workday, the starting odometer of the next dated workday is compared against the previous workday's latest completed ending odometer. **Friday 125,000 → Monday 125,050 = 50 inferred personal km**. A live preview appears as soon as the next workday's starting odometer is entered.
- Inferred personal travel is visibly tagged **AUTO PERSONAL**, counted in personal distance and Trips but **not charged to customers**. The next workday date is used for reporting because the actual day/time of the private driving is unknown. No GPS tracking occurs.
- Manually logged personal odometer intervals between the two workdays are subtracted from the inferred gap, avoiding double counting. An unfinished personal trip suppresses inference for an ambiguous gap. No inference is made for negative/reversed odometers, open previous workdays, gaps longer than 14 days, or across more than one unfinished workday. No automatic inferences occur between work trips on the same calendar day.
- Auto-personal rows are **derived, not inserted as permanent trip records**. Editing/deleting work or personal entries automatically recalculates the inferred distance; original odometer records and the auto-detection settings are included in ZIP/Google Drive backups, so the estimates can be reconstructed on restore. The PDF audit lists inferred entries as estimates, not GPS-verified trips.

### v1.5 — Multiple fuel surcharge methods per client

- One client rate card can store **several fuel surcharge choices at once**, each with its own independent client charge-out rate: per actual kilometre, per truck hour, flat per trip and percentage of vehicle charges. Enable and configure the methods used by that client, and optionally choose a default.
- Work trips now show a prominent **Fuel surcharge for this location** selector. After selecting the client, choose the method used at that particular job site; the matching client-specific rate fills automatically. A hint shows the selected client charge-out amount, and the **Adjust rates for this trip** section still permits an individual exception.
- Choosing a surcharge type automatically enables the fuel surcharge checkbox; selecting None disables it. The existing **Apply fuel surcharge** checkbox remains as a separate on/off override. A per-hour surcharge uses recorded truck hours even if hourly truck billing is disabled; a per-actual-km surcharge uses odometer distance, not billable distance. The 85% earnings share is applied once as before.
- Historical trips preserve their saved surcharge method, rate and earnings when client rates change. Old clients with a single legacy surcharge are shown as having that one enabled method until edited, with no destructive migration. New client cards store `surcharge_options` plus a compatible legacy default. Both are preserved in full ZIP and Google Drive backups.
- The audit PDF lists the selected surcharge method and saved rate for every work trip and all currently enabled surcharge methods for each client. No database schema migration is necessary.

### v1.6 — first-run guided tutorial and replay in Data

- New installations with an empty local TruckLedger database automatically see a polished **10-step Getting Started** walkthrough the first time the app is opened. Existing users upgrading with trips, clients, expenses or settings are **not interrupted**.
- The tutorial covers setting up the truck and 85% owner's share, client and multiple fuel-surcharge methods, starting and finishing a workday, billed vs actual km, automatic personal-km detection, fuel/maintenance receipts, Overview/Invest and net opening YTD, and Google Drive/manual ZIP/PDF backups.
- The full-screen guide works offline, uses Next, Back, Skip and Done, and honours Reduce Motion. There are no tutorial text fields or native modal dialogs, protecting the installed iPhone app's keyboard workaround.
- **Data & backup → Getting started → View Tutorial** replays the full guide whenever requested. A small `settings` record `tutorial_first_open_seen` is written on first startup (even if skipped) to avoid repeating the welcome on every launch; it is included in normal backups. This does not change earnings, mileage, receipts, client rates or Google Drive connections.

### v1.6.1 — install from the browser on iOS or Android

- The first-run tutorial now includes **Save TruckLedger to your Home Screen** immediately after the welcome screen. It explains installing from iPhone/iPad **Safari → Share (or Page Menu → Share) → Add to Home Screen → Open as Web App (if offered) → Add**, and Android **Chrome → ⋮ → Install and create shortcut / Install app / Add to Home screen → Install** (labels can vary by browser version).
- The guide warns against deleting an existing installation that contains unbacked-up records, since an installed Home Screen app can have separate local storage from the browser.
- This is an instructional step, not an automatic installation button. The guide is now 11 screens and remains first-launch-only on new installations, with a View Tutorial option in Data & backup. It does not alter mileage logs, expenses, clients, receipts, or cloud backups.

### v1.7 — refined offline-first everyday experience

- Trips has an instant **Search** field for client, destination, notes, date and odometer. Filters work on both manually recorded and automatically inferred personal trips. The matching trip count and kilometre total update without rerendering the screen or dismissing the iPhone keyboard.
- Overview now offers a prominent **Finish** shortcut for the newest unfinished work trip, opening the existing saved trip directly. Trips and earnings calculations are unchanged.
- The optional `polish.js` module adds tiny tactile clicks where the browser supports `navigator.vibrate` (generally Android) and short save-confirmation feedback. Unsupported platforms silently keep the normal visual feedback; Reduce Motion disables haptics.
- When a new service worker takes over an already controlled page, a small **Update ready** notice offers Refresh or Dismiss. Refresh is blocked while editing a record or reading the tutorial, preventing accidental loss of unsaved entry data. There is no forced reload. Navigation, offline storage and backups continue working if `polish.js` fails to load.
- Shell cache v23 precaches the new optional script and updated app/styles for offline Home Screen use. No database schema changes or migrations.

### v1.8 — new brand identity, animated route launch and native-feeling motion

- Official slogan is **Track every kilometre. Know every dollar.**, reflected in the app header, metadata, first-run guide and install manifest.
- The app's route-navigation emblem is a new original teal pointer over a winding road. The updated scalable `icon.svg`, iOS `apple-touch-icon.png` (192 px), and Android/PWA 192 px and 512 px PNG assets are included and versioned for fresh installs.
- Added original generated `splash.webp` artwork with the new icon, name and slogan. It shows as a lightweight **in-app** launch visual and fades out after the first render. It is not an Apple-provided native launch screen. The `splash.js` controller is optional, has a CSS failure fallback, and never intercepts touches or inputs.
- Refined page transitions, dashboard card arrivals, bar-chart reveals and animated earnings counters. Transitions use opacity/transform and last a few hundred milliseconds; **Reduce Motion** disables them. No new animation libraries or page-visit delays were introduced.
- Updated offline shell v24 precaches the new icon, full brand splash, manifest and all versioned frontend assets. No changes were made to database schemas, saved work/personal kilometres, financial calculations, Google Drive backups or the iPhone full-page editor keyboard workaround.
- iOS can retain its previously installed Home Screen icon in SpringBoard even after webpage asset updates. Do **not** delete a Home Screen installation with local data just to change its icon; export and verify a full ZIP backup first if reinstalling becomes necessary.

### v1.9 — unhurried transitions and instant, longer splash

- The branded splash is styled in critical inline CSS directly in `index.html` and the background art is preloaded. This makes the splash visible on first paint instead of relying on a full stylesheet or late image fetch before it appears.
- The splash now stays visible for at least **1.45 seconds from splash script startup**, then fades smoothly over **430 ms**. A 3.1-second JavaScript safety exit and a separate CSS safety fade stop a failed startup from trapping the user. The overlay is still pointer-events:none, so it cannot block entry or a recovery action.
- Page transitions: **440 ms**, dashboard/investment card reveals: **590 ms**, bar-graph growth: **720 ms**, mix bar reveals: **660 ms**, financial counters: **590 ms**. These are CSS or requestAnimationFrame effects; the new page is rendered immediately, with no artificial delay to tapping or typing.
- The full-page Home Screen editor and native iOS keypad are unchanged. Reduce Motion still disables decorative animations. No changes to IndexedDB, Google Drive backup, receipts, client rates or mileage calculations.
- Offline cache v25 includes the updated CSS, splash controller and motion module, with coherent versioned HTML script references. No Home Screen uninstall or storage clearing is needed to get the update.

### v2.0 — deliberate ~1-second entry-card rise and unified motion

- Adding/editing a trip now opens with a **1.1-second floating-up card** rather than the previous 340 ms fade. Other full-page editor forms use a 1-second rise, and Safari/desktop modal sheets move as one coherent panel rather than layering nested animations.
- Existing installed-iPhone keyboard reliability remains first priority: the full-page editor stays in normal document flow, native decimal keyboards remain untouched, and focusing an input immediately cancels the panel's transform animation. Users can interact immediately; animations never delay opening or saving.
- Tab navigation is a consistent **680 ms** directional slide. A switch of the reporting range no longer moves the *whole* screen; the overview earnings hero and trend chart provide the deliberate focal motion. Bars grow over **1,050 ms**, earnings counters transition over **780 ms**, and secondary dashboard cards don't all animate independently.
- No animation libraries, no record schema changes, no changes to earnings, personal kilometres, receipts or Google Drive backup. Reduce Motion continues to turn off nonessential motion.
- Offline shell v26 precaches versioned app, style and motion modules. Old installed Home Screen data is preserved, and an uninstall is never needed.

### v2.1 — Actual animated video as launch splash

- Uses the user's original animated route-arrow footage, not a replacement image. The cropped, silent H.264 file `splash-logo.mp4` is about 256 KB / 5.3 seconds, with a matching `splash-logo-poster.webp` fallback (about 16 KB).
- The logo animates in a centered frame with **crisp HTML title and slogan** underneath, rather than showing the low-resolution lettering embedded in the source movie.
- Video autoplay is muted and inline, including iOS Home Screen. If autoplay is blocked (for example, iOS Low Power Mode), the matching still poster remains. The splash is held for about 3.8 seconds plus a 540ms fade, with a fail-safe timeout. Reduce Motion skips it.
- Service worker cache v27 precaches the full video and poster, including proper 206 partial-content responses for Safari's Range requests when offline. No user records, billing functions, receipt data, backups, database versions, or iPhone keyboard behavior were changed.

## Automatic Google Drive backup and guarded multi-device sync

TruckLedger now also includes **Data & backup → Automatic backup & device sync**, in addition to its existing manual cloud ZIP backup/restore buttons. Connecting Google Drive through the existing OAuth flow enables this optional automatic feature. The app uses the same OAuth web-client ID and the same limited `drive.appdata` scope already in use, and stores a distinct `TruckLedger_AutoSync_v1_` series of ZIP backups. It does **not** touch existing `TruckLedger_Backup_` manual cloud backups.

- Local IndexedDB remains authoritative while offline; the backup contains companies, work/personal trips, expenses, settings, audit history, and full binary receipts. Auto-save is debounced after changes and sync checks occur approximately once a minute while the app is open, online, and authorized.
- Each cloud snapshot is a restorable standard TruckLedger ZIP in the user's hidden Google Drive application-data folder. Revision parent IDs are used to detect conflicting device changes and protect history.
- First-time connection to an existing cloud history requires explicit choice if the device data differs. Concurrently edited branches pause automatic syncing. The conflict screen offers **Use cloud version** or **Keep this device version**, plus a separate full local ZIP download. These are whole-database choices, not automatic per-record merging.
- Auto restoration verifies the complete cloud ZIP and every receipt against the stored revision fingerprint, uploads a separate local safety ZIP, and rechecks for concurrent changes before replacing local records. Actual cloud auth and multi-device flows require live user testing.
- Cloud authorization expires, so **Reconnect Google account** is occasionally required. Background syncing cannot continue when the app is closed or browser authorization has expired.
- Existing manual **Back up to Google Drive**, **Find my cloud backups**, and **Restore selected cloud backup** workflows remain intact.
- The local and cloud backups are independent of the public GitHub Pages repository. Never publish user records, receipts, OAuth access tokens, or client secrets.
- Cloud auto-sync backups are limited to 250 MB per ZIP and are retained as historical revisions. Periodically export a local ZIP even if sync appears healthy. Google storage quotas still apply.

**Start safely:** Export a full ZIP backup on the existing primary device, connect its Google account, confirm an initial cloud backup, and only then connect a second device. Review any first-time sync conflict before choosing the cloud copy. Do not uninstall an app or clear its storage until the records and receipts have been verified on the other device.

### Oil change intervals & receipt-backed reminders (offline shell v29)

- Open **Data → Oil change schedule** to enter the service interval, the kilometres of advance notice (initial suggestion: 200 km), and the odometer at the last oil change. A setup is optional; no reminder appears before configuration.
- The Overview card uses the highest actual recorded odometer from trip starts, trip ends, and expenses, including personal driving and open trips. It never uses billed distance or reporting-period totals. The app cannot track unlogged mileage automatically.
- At or within the configured warning distance, a reminder card opens on app startup or when returning to the app, and also when a saved reading first crosses the threshold. Later dismisses only that session; overdue reminders continue.
- **Record oil change** opens a vehicle-cost form with Oil change selected. Enter the actual service date, odometer, cost, attach a photo/PDF receipt, and confirm completion. A valid confirmed expense and its receipt are committed together; the next due odometer is the confirmed service odometer plus your chosen interval. Older services do not supersede newer services. Removing the proof or deleting the confirmed expense causes the schedule to fall back to the preceding service or initial odometer.
- Settings, confirmed expenses, audit history and original receipts are included in existing ZIP and optional Google Drive backups. No database migration or app reinstall is required.

### Guided setup and automatic on-device ZIP backups (offline shell v30)

- **Data → Guided setup & practice** starts or resumes an in-context walkthrough. It opens the actual settings and client forms, describes fields beside the inputs, and advances only after successful real saves (or explicit skip). The example trip and expense forms are marked as practice and intercepted before any database writes. Practice receipts never become saved files. Progress is stored only in this browser, and new users can pause or skip without losing real saved settings.
- **Data → Automatic local backups** automatically creates a complete standard TruckLedger ZIP snapshot on this device after each successful record refresh, including original receipt binaries. The backup uses a separate IndexedDB, with an atomic latest/previous rotation. It retains the last successful copy if the next write fails, and temporarily falls back to only the latest where storage quota requires it.
- The same ZIP can be saved independently through the phone’s share/download flow or restored through the existing confirmed restore process. Supported browsers can also connect a user-selected local folder for automatic writes to `TruckLedger_auto_latest.zip`. On browsers without folder access (including iPhone web apps), saving the independent Files copy requires the user to choose Save to Files. App storage is not an independent external copy and can be removed by clearing website data or uninstalling. A folder link is local to this browser and is not included in cloud backups.
- The automatic backup queue captures the records and matching receipt references together, avoids redundant unchanged backups, and reports failures separately from successful entry saves. Existing Google Drive and manual ZIP/PDF workflows remain available.
