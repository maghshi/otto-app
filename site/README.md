# OTTO website (ottoroastery.com)

The public website: home, crops, blog, programme pages, the café contact form, and its admin page at `/admin`.

- `pages/` — the pages as written (Arabic, with English through `i18n.js`). They talk to a small database
  interface, `window.claude.use('db')`.
- `src/` — that interface on top of Firebase: `backend.js` for the public pages (Firestore only) and
  `backend-admin.js` for `/admin` (sign-in, Firestore, image upload to Storage under `site/`).
- `build.mjs` — makes `site/dist` (the public site) and `site/dist-admin` (the admin panel, on its own address). Needs the app's packages: `npm ci --prefix web && node site/build.mjs`.

Data lives in the same Firebase project as the app, in collections prefixed `site_` (rules in `../firestore.rules`).
Admins are the app's admins with the **content** permission; they sign in on the admin panel's own address (Hosting target `siteadmin`) with the same email and password. The public site has no link to it.
The first time, the admin page offers to fill the database with the starter content from `pages/defaults.js`.

Hosting: target `site` in `../firebase.json`, address set in `../.firebaserc`. "Deploy to test" builds and deploys it
together with the app. To put it on ottoroastery.com, connect the domain to this Hosting site (HOSTING.md, Way A).

Checked so far: the pages load with the Firebase backend bundled in and fall back to the starter content when the
database cannot be reached. Reading and writing real data is only verified once it is deployed.
