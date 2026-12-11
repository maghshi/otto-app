// Copy this file to web/firebase-config.js and fill it in. Nothing here is secret: these values identify
// the project to the browser, and access is controlled by the security rules and Cloud Functions.
// While it still says YOUR-…, the app runs on the built-in demo backend.
window.OTTO_CONFIG = {
  env: 'test',                       // 'test' shows a "test environment" label; use 'live' for production
  region: 'me-central1',             // must match OTTO_REGION in functions/.env.<project>
  emulators: false,                  // true only when running the Firebase Emulator Suite locally
  firebase: {
    apiKey: 'YOUR-API-KEY',
    authDomain: 'YOUR-PROJECT.firebaseapp.com',
    projectId: 'YOUR-PROJECT',
    storageBucket: 'YOUR-PROJECT.firebasestorage.app',
    messagingSenderId: '000000000000',
    appId: 'YOUR-APP-ID'
  },
  moyasar: {
    publishableKey: 'pk_test_YOUR-KEY', // the PUBLISHABLE test key only. The secret key never goes in this file.
    // Take the current asset addresses from Moyasar's "Basic integration" guide and paste them here:
    js: '',
    css: ''
  }
};
