# Putting OTTO on your own domain

The app has two addresses: the customer app and the admin panel. Both are plain files; the data, sign-in and payments
run on Firebase and Moyasar. There are two ways to put them on your domain. **Way A is recommended.**

Important: the files built today talk to the **test** environment (project `otto-test-59c80`, Moyasar test keys, and a
"test environment" label in the app). Use them to try your domain. For real customers, set up the live environment
first (SETUP.md, section 9) and rebuild.

---

## Way A (recommended): connect your domain to Firebase Hosting

Nothing to upload. Firebase already serves the app; you only point your domain at it. You get a free SSL certificate,
and every deploy from GitHub updates the domain automatically.

Suggested addresses: `app.yourdomain.com` (customers) and `admin.yourdomain.com` (admin). Both open the same site:
customers use the root, admins add `/admin`.

1. Firebase console → **Hosting** → **Add custom domain**.
2. Type `app.yourdomain.com` → Continue. Firebase shows one or two DNS records (type and value).
3. Open where your domain is managed (the company you bought it from) → DNS settings → add exactly those records → save.
4. Back in Firebase press **Verify**. The certificate is issued within minutes to a few hours.
5. Repeat for `admin.yourdomain.com` if you want a separate admin address.
6. Firebase console → **Authentication → Settings → Authorized domains → Add domain**: add each address you connected.
   Without this, sign-in by phone or email is refused on the new address.
7. Open `https://app.yourdomain.com` and `https://admin.yourdomain.com/admin`.

---

## Way B: upload the files to your own web hosting

Use this if you already have hosting (cPanel or similar) and want the files there.

Files (in `out/` after running `node scripts/package-web.mjs`, also sent to you as zips):

- `otto-website.zip` — customer app at the root of the site, admin panel at `/admin`
- `otto-admin-site.zip` — the admin panel alone, for a separate address such as `admin.yourdomain.com`

Steps:

1. In your hosting control panel open **File Manager** and go to the folder of the domain (usually `public_html`;
   for a subdomain, its own folder).
2. Upload `otto-website.zip` there and choose **Extract**. `index.html` must sit directly in that folder, not inside
   a subfolder.
3. (Optional, separate admin address) Create the subdomain `admin.yourdomain.com` in the control panel, open its
   folder, upload and extract `otto-admin-site.zip`.
4. Make sure the site opens with **https** (enable the free SSL / Let's Encrypt in the control panel). Sign-in and
   payment do not work over plain http.
5. Firebase console → **Authentication → Settings → Authorized domains → Add domain**: add your domain(s).
6. If you use the separate admin address, open `firebase-config.js` in the admin folder and add this line inside the
   settings, so the "open the app" button goes to the customer site:
   `appUrl: 'https://app.yourdomain.com',`
7. Open the site, sign in with your phone, place a test order.

What is different from Way A: after every change to the app you must upload the new files again yourself, and the
mobile apps should point at this address (`mobile/capacitor.config.json` → `server.url`).

---

## Checklist after either way

- The address opens with a padlock (https).
- Phone sign-in sends/accepts the code (the domain is in Authorized domains).
- A card payment with the test card returns to your domain and shows "paid".
- `/admin` opens the admin sign-in.
