# Setting up the OTTO test environment

Goal: the app and admin panel running on a Firebase **test** project with Moyasar in **test mode**, before anything live.
Do the steps in order. Nothing here needs a terminal except the optional mobile build.

Keys: the files in this repo hold only public identifiers. **Secret keys never go in the repo, the app, or a chat** — they go
straight into GitHub Secrets or Google Secret Manager, typed by you.

## 1. Firebase project (about 30 minutes)

1. Create a project at console.firebase.google.com, for example `otto-test`. Create a second one later for live; never test on live.
2. Upgrade it to the **Blaze** (pay-as-you-go) plan. Cloud Functions and SMS sign-in codes need it. Set a budget alert.
3. **Authentication → Sign-in method:** enable **Phone** and **Email/Password**.
   Under Phone → "Phone numbers for testing", add a test number and code (for example `+966 500000001` / `123456`) so testers
   are not sent real SMS.
4. **Firestore Database → Create database**, production mode. Pick the location closest to your customers and **write it down** —
   it cannot be changed later. Use the same region for functions (step 3 below). Check which regions your account is offered;
   the files assume `me-central1`.
5. **Storage → Get started**, same location.
6. **Project settings → Your apps → Web app (</>):** register an app and copy the `firebaseConfig` values.

> Personal-data note: customer names, phone numbers and orders will be stored in this project. Have OTTO's legal adviser confirm the
> hosting location and privacy policy against Saudi PDPL before going live. This guide does not settle that.

## 2. Put the project's public settings in the repo

1. Copy `web/firebase-config.example.js` to `web/firebase-config.js` and fill in the values from step 1.6. Set `region`.
2. Copy `functions/.env.example` to `functions/.env.<project-id>` (for example `functions/.env.otto-test`) and set:
   - `OTTO_REGION` — the same region as Firestore.
   - `OTTO_ADMIN_EMAILS` — comma-separated emails that may be admins.
   - `SMS_PROVIDER=log` — keep this for the test environment.
3. Commit both files. They contain no secrets.

## 3. Moyasar test mode (about 15 minutes)

1. Create an account at moyasar.com. A new account starts in test mode with test keys; no contract is needed to test.
2. Publishable **test** key (`pk_test_…`): put it in `web/firebase-config.js` → `moyasar.publishableKey`.
   Also paste the form's script and stylesheet addresses from Moyasar's "Basic integration" guide into `moyasar.js` and `moyasar.css`.
3. Secret **test** key (`sk_test_…`): GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**,
   name it exactly `MOYASAR_SECRET_KEY`, paste the key as the value. The deploy copies it into Google Secret Manager,
   and refuses a live key. Do not put it anywhere else.
4. Test cards are listed in Moyasar's testing guide (a mada and a Visa number that approve, and ones that fail).

## 4. Deploy (about 15 minutes, then a few minutes per deploy)

1. Google Cloud Console → **IAM → Service accounts → Create**, for example `github-deploy`. Grant it the roles Firebase lists for
   CI deploys (Firebase Admin, Cloud Functions Admin, Service Account User, Secret Manager Admin are the usual set).
   Create a JSON key for it and download it.
2. GitHub repo → **Settings → Secrets and variables → Actions:**
   - Variables → `FIREBASE_PROJECT_ID` = your test project id.
   - Secrets → `FIREBASE_SERVICE_ACCOUNT` = the whole JSON file contents. Then delete the downloaded file.
3. GitHub → **Actions → "Deploy to test" → Run workflow.**
   The first run commonly stops on a missing API or permission; the log names it. Enable it and run again.
4. Open `https://<project-id>.web.app` (app) and `https://<project-id>.web.app/admin` (admin panel).

## 5. First admin

1. Firebase console → **Authentication → Users → Add user:** an email from `OTTO_ADMIN_EMAILS`, with a strong password.
2. Open `/admin`, sign in. It will ask you to confirm the email: press "أرسل رابط التأكيد", open the link in your inbox,
   come back and press "تحققت — ادخل".
3. To add or remove admins later: change `OTTO_ADMIN_EMAILS`, redeploy, and add or delete the user in Authentication.
   (Removing an email from the list does not strip a role already granted — also delete or disable that user.)

## 6. Test checklist

- [ ] Sign in on the app with the test phone number and code.
- [ ] Cash order: appears on the admin "الطلبات" board; changing its status updates the customer's order page.
- [ ] Card order with a Moyasar test card that approves: order shows "مدفوع"; stamps and points are added only after payment.
- [ ] Card that fails: order stays "بانتظار الدفع" and is cancelled after 30 minutes.
- [ ] Daily Pass purchase, one Coffee of the Day discounted per day, pause and resume.
- [ ] Book a paid night and a free event; seats go down; cancelling frees them.
- [ ] OTTO Moment request appears under "الحجوزات" and can be confirmed.
- [ ] Admin: change a price, hide an item, edit the banner, upload an image — each shows in the app.
- [ ] A normal customer account opening `/admin` is refused.

## 7. Start these now — they take days or weeks

| Item | Why | Who |
|---|---|---|
| **SMS sender name** | Order notifications by SMS need a sender name registered in Saudi Arabia through a provider; providers quote about two weeks. Sign-in codes are sent by Firebase and do not wait on this. | OTTO, with the chosen SMS provider |
| **D-U-N-S number** | Apple and Google both ask for it for company developer accounts. | OTTO |
| **Apple Developer and Google Play accounts** | Needed for TestFlight and Play testing. | OTTO |
| **Moyasar live activation** | Live keys need the merchant onboarding to finish. | OTTO |
| **Rewaa** | No public developer API was found; ask Rewaa whether they can give API access for pushing app orders into the POS. Until then staff enter app orders by hand. | OTTO |
| **Privacy policy and terms** | Required by both stores and by PDPL. | OTTO + legal |
| **Domain** | For example `app.otto…` and `admin.otto…` instead of the `web.app` address. | OTTO |

## 8. Mobile test builds

See `mobile/README.md`. It needs the deployed web address from step 4 and a Mac.

## 9. Going live later

A second Firebase project, live Moyasar keys in that project's Secret Manager, `env: 'live'` in its `firebase-config.js`,
`SMS_PROVIDER` implemented in `functions/sms.js`, and the test checklist repeated on live with one real small payment and a refund.
