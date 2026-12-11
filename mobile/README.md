# OTTO mobile apps (iOS and Android)

Two ready app projects that wrap the OTTO web app in a native shell (Capacitor 7):

- `ios/App/App.xcodeproj` — open with Xcode
- `android/` — open with Android Studio

The shell opens the address in `capacitor.config.json` → `server.url`. It is set to the **test** site
(`https://otto-test-59c80.web.app`). Change it to your live address before a public release, then run `npx cap sync`.

App id: `sa.otto.app` (must match the app you create in App Store Connect and Google Play; to change it, edit
`capacitor.config.json`, then rename it in Xcode → Signing and in `android/app/build.gradle`).

Both projects are compiled by the "Mobile build check" workflow on GitHub (Actions tab). That check proves they build;
it does not sign or upload them. **Store files must be signed with your own Apple and Google identities**, which is why
the last step is done on your Mac.

## What you need on the Mac

- Node.js 20 or newer (nodejs.org) — once: `cd mobile && npm install`
- Xcode (Mac App Store) for iOS
- Android Studio (developer.android.com/studio) for Android

## iPhone: upload to App Store Connect / TestFlight

1. In App Store Connect → Apps → **+** → New App: platform iOS, bundle ID `sa.otto.app` (register it first under
   developer.apple.com → Identifiers if it is not in the list), name OTTO.
2. Open `mobile/ios/App/App.xcodeproj` in Xcode. Wait for "Resolving packages" to finish.
3. Click **App** in the left sidebar → **Signing & Capabilities** → tick **Automatically manage signing** → choose your **Team**.
4. In the top bar choose the device **Any iOS Device (arm64)**.
5. Menu **Product → Archive**. When it finishes the Organizer window opens.
6. **Distribute App → App Store Connect → Upload**. After 10–20 minutes the build appears under TestFlight.
7. For each new upload raise the version: target App → General → Version / Build.

## Android: make the file for Google Play

1. Open the `mobile/android` folder in Android Studio. Wait for "Gradle sync" to finish.
2. Menu **Build → Generate Signed App Bundle / APK…** → **Android App Bundle** → Next.
3. **Create new…** key store: choose where to save it (keep it OUTSIDE this project folder), set passwords, alias `otto`,
   fill your name / organisation → OK. **Back this file and its passwords up. You need the same key for every update.**
4. Next → **release** → Create. The file is written to `mobile/android/app/release/app-release.aab`.
5. Google Play Console → Create app → Testing → Internal testing → Create new release → upload the `.aab`.
6. For each new upload raise `versionCode` (and `versionName`) in `mobile/android/app/build.gradle`.

To try the app on an Android phone without the store: GitHub → Actions → Mobile build check → latest run →
download **otto-android-debug-apk** and install it.

## Known gaps before a public store release

- **Apple review:** Apple can reject apps that are only a wrapped website (guideline 4.2). TestFlight testing is not
  affected. Adding push notifications and Apple Pay makes approval much more likely.
- **Apple Pay / Google Pay:** not wired. The card form (mada, Visa, Mastercard) works inside the shell.
- **Push notifications:** not included yet.
- **Phone sign-in and card payment inside the shell have not been tried on real devices yet.** Test both on TestFlight /
  internal testing before going wider.
- The app needs an internet connection; offline it shows a short "check your connection" page.
