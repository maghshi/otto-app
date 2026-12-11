// Public settings for the OTTO TEST project. Nothing here is secret: these values identify the project
// to the browser, and access is controlled by the security rules and Cloud Functions.
window.OTTO_CONFIG = {
  env: 'test',                       // 'test' shows a "test environment" label; use 'live' for production
  region: 'me-central1',             // Cloud Functions region; must match OTTO_REGION in functions/.env.otto-test-59c80
  emulators: false,
  firebase: {
    apiKey: 'AIzaSyDmIz6wyj2dAJPumvclwiFAuB41M9g7y9A',
    authDomain: 'otto-test-59c80.firebaseapp.com',
    projectId: 'otto-test-59c80',
    storageBucket: 'otto-test-59c80.firebasestorage.app',
    messagingSenderId: '758322569977',
    appId: '1:758322569977:web:66a9201d4ef62cd7377828',
    measurementId: 'G-G6KE5ZHQD9'
  },
  moyasar: {
    publishableKey: 'pk_test_YOUR-KEY', // the PUBLISHABLE test key only. The secret key never goes in this file.
    // Take the current asset addresses from Moyasar's "Basic integration" guide and paste them here:
    js: '',
    css: ''
  }
};
