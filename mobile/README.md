# OTTO mobile apps (iOS and Android)

The apps are a thin native shell (Capacitor) around the hosted web app, so the screens are exactly the ones on the web.
**This folder is configuration only. It has not been built or run** — building needs a Mac with Xcode (iOS) and Android Studio.

## Build for testing

1. Deploy the web app first (see `../SETUP.md`) and put its address in `capacitor.config.json` → `server.url`.
2. Choose the real bundle id and put it in `appId` (it must match the app you create in App Store Connect and Google Play).
3. On a Mac:
   ```
   cd mobile
   npm install
   npx cap add ios && npx cap add android
   npx cap sync
   npx cap open ios       # Xcode → set the signing team → Product → Archive → upload to TestFlight
   npx cap open android   # Android Studio → Build → Generate Signed Bundle → upload to Play internal testing
   ```
4. In the Firebase console → Authentication → Settings → Authorized domains, the hosted domain is already allowed.
   Phone sign-in inside the app shell must be tested on real devices.

## Known gaps before a public release

- **Apple review:** Apple can reject apps that are only a wrapped website. Plan native additions (push notifications at least) before submitting for review. TestFlight internal testing is not affected.
- **Apple Pay:** not wired. The card form (mada / Visa / Mastercard) works in the shell; Apple Pay needs Moyasar's native SDK or a Capacitor plugin plus an Apple Merchant ID.
- **Push notifications:** not included yet.
- **App icons and splash screens:** not generated yet.
