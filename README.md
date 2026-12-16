# طب

A small web app for a medical batch: reps log lecture and lab changes in a second, a second rep confirms,
admins decide when they disagree, and the whole batch sees what changed on one open page.

- Hosting: GitHub Pages serves the `docs/` folder (plain files, no server).
- Data: Firebase (free Spark plan). Firestore holds everything, including voice notes, PDFs and photos,
  stored in pieces of about 900 KB so no paid Cloud Storage is needed. Firebase Authentication (Email/Password)
  is used behind the scenes: people only ever type a 4-digit (reps) or 6-digit (admins) code.
- Rules: `firestore.rules`. Only signed-in reps and admins can read the schedule, entries and names.
  The batch page shows published changes only, with no rep names.
- Roles: the first person to open the site after setup becomes the owner. The owner adds admins and turns on
  three switches per admin: reps (add, rename, move, codes), app name, and role names.

## Build

    npm install
    ./build.sh          # bundles src/ into docs/

## Test locally

    npx firebase emulators:start --only auth,firestore --project demo-tib
    node test/flow.test.mjs   # rules and data flows
    node test/ui.test.mjs     # screens in a fake browser

## Connect to a Firebase project

Put the web app settings from the Firebase console into `docs/config.js`:

    window.TIB_CONFIG = { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." };

These settings are not secret; the security rules protect the data.
