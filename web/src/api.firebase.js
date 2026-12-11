// Real backend: Firebase Auth (phone OTP for customers, email+password for admins), Firestore,
// Cloud Functions and Storage. Has the same interface as api.mock.js.
// NOTE: this file is type-checked and bundled, but it has not been run against a live Firebase project yet.
import { initializeApp } from 'firebase/app';
import { getAuth, onIdTokenChanged, RecaptchaVerifier, signInWithPhoneNumber, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, doc, collection, query, where, orderBy, limit, onSnapshot, setDoc, deleteDoc, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, httpsCallable, connectFunctionsEmulator } from 'firebase/functions';
import { getStorage, ref as sref, uploadBytes, connectStorageEmulator } from 'firebase/storage';
import { SECTIONS } from '../../shared/defaults.js';
import { e164SA, validPhoneSA } from '../../shared/logic.js';

export function makeFirebaseApi(cfg) {
  const app = initializeApp(cfg.firebase);
  const auth = getAuth(app), db = getFirestore(app), fns = getFunctions(app, cfg.region || 'me-central1'), storage = getStorage(app);
  // Admin lists. Right after the admin role is granted, Firestore can still be holding the old token for a
  // moment and refuse the first read; retry a few times instead of leaving the board empty until a reload.
  function adminWatch(q, cb, name, tries = 0) {
    let stop = () => {}, dead = false;
    stop = onSnapshot(q, (s) => cb(list(s)), (e) => {
      if (dead) return;
      if (e && e.code === 'permission-denied' && tries < 6) {
        setTimeout(async () => { if (dead) return; try { if (auth.currentUser) await auth.currentUser.getIdToken(true); } catch (x) {} stop = adminWatch(q, cb, name, tries + 1); }, 1200 * (tries + 1));
      } else { console.error(name, e); cb([]); }
    });
    return () => { dead = true; stop(); };
  }
  auth.languageCode = 'ar';
  if (cfg.emulators) { // local development with the Firebase Emulator Suite (see SETUP.md)
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectFunctionsEmulator(fns, '127.0.0.1', 5001);
    connectStorageEmulator(storage, '127.0.0.1', 9199);
  }
  const call = (name) => async (data) => {
    try { return (await httpsCallable(fns, name)(data || {})).data; }
    catch (e) { throw Object.assign(new Error(e.message || 'failed'), { code: e.message || e.code, details: e.details || null }); }
  };
  const err = (code) => Object.assign(new Error(code), { code });
  const authErr = (e) => { console.error('auth', e && e.code, e && e.message); return authErr0(e); };
  const authErr0 = (e) => err(({ 'auth/operation-not-allowed': 'sms_not_enabled', 'auth/captcha-check-failed': 'captcha_failed', 'auth/quota-exceeded': 'too_many_requests', 'auth/invalid-verification-code': 'bad_code', 'auth/code-expired': 'otp_expired', 'auth/invalid-phone-number': 'bad_phone', 'auth/too-many-requests': 'too_many_requests',
    'auth/invalid-credential': 'bad_credentials', 'auth/wrong-password': 'bad_credentials', 'auth/user-not-found': 'bad_credentials', 'auth/invalid-email': 'bad_credentials', 'auth/network-request-failed': 'network' })[e && e.code] || 'auth_failed');
  let verifier = null, confirmation = null, uid = null;
  const list = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const noop = () => {};
  const mine = (col, n, cb) => (uid ? onSnapshot(query(collection(db, col), where('uid', '==', uid), orderBy('createdMs', 'desc'), limit(n)), (s) => cb(list(s)), (e) => { console.error(col, e); cb([]); }) : (cb([]), noop));
  const bucket = cfg.firebase.storageBucket;

  return {
    mode: 'firebase',
    env: cfg.env || 'test',
    otpHint: '',
    adminHint: null,
    pay: { mock: false, publishableKey: cfg.moyasar && cfg.moyasar.publishableKey, js: cfg.moyasar && cfg.moyasar.js, css: cfg.moyasar && cfg.moyasar.css },

    onAuth(cb) {
      // onIdTokenChanged also fires on every user.reload(), so only report real changes; otherwise a listener
      // that reloads the user (adminSync does) would call itself for ever.
      let last = '';
      return onIdTokenChanged(auth, async (u) => {
        uid = u ? u.uid : null;
        if (!u) { if (last !== 'out') { last = 'out'; cb(null); } return; }
        const t = await u.getIdTokenResult();
        const me = { uid: u.uid, phone: u.phoneNumber || '', email: u.email || '', emailVerified: !!u.emailVerified, admin: t.claims.admin === true, super: t.claims.super === true, perms: Array.isArray(t.claims.perms) ? t.claims.perms : [] };
        const sig = JSON.stringify(me);
        if (sig === last) return;
        last = sig; cb(me);
      });
    },
    async sendOtp(phone, containerId) {
      if (!validPhoneSA(phone)) throw err('bad_phone');
      try {
        if (!verifier) verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
        confirmation = await signInWithPhoneNumber(auth, e164SA(phone), verifier);
        return true;
      } catch (e) { try { if (verifier) verifier.clear(); } catch (x) { /* already gone */ } verifier = null; throw authErr(e); }
    },
    async confirmOtp(code) {
      if (!confirmation) throw err('otp_expired');
      try { await confirmation.confirm(String(code).trim()); confirmation = null; return true; } catch (e) { throw authErr(e); }
    },
    async signOut() { await signOut(auth); },
    saveProfile: (name, car) => call('saveProfile')(car ? { name, car } : { name }),
    watchMe(cb) { return uid ? onSnapshot(doc(db, 'users', uid), (s) => cb(s.exists() ? s.data() : null), (e) => { console.error('me', e); cb(null); }) : (cb(null), noop); },
    watchOrders: (cb) => mine('orders', 50, cb),
    watchBookings: (cb) => mine('bookings', 30, cb),
    watchConfig(cb) {
      const un = SECTIONS.map((s) => onSnapshot(doc(db, 'config', s), (snap) => {
        if (snap.metadata.fromCache && !snap.exists()) return; // nothing confirmed yet
        cb(s, snap.exists() ? snap.data() : null, !snap.metadata.fromCache);
      }, (e) => console.error('config', s, e)));
      return () => un.forEach((f) => f());
    },
    watchSeats(cb) { return onSnapshot(collection(db, 'seats'), (s) => { const m = {}; s.docs.forEach((d) => { m[d.id] = d.data().booked || 0; }); cb(m); }, (e) => console.error('seats', e)); },

    placeOrder: call('placeOrder'),
    setArrived: (id) => call('setArrived')({ id }),
    startPass: call('startPass'),
    passAction: (action) => call('passAction')({ action }),
    bookExperience: call('bookExperience'),
    requestMoment: call('requestMoment'),
    cancelBooking: (id) => call('cancelBooking')({ id }),
    attachPayment: call('attachPayment'),
    verifyPayment: (paymentId) => call('verifyPayment')({ paymentId }),
    async mockPay() { throw err('not_available'); },

    async adminSignIn(email, password) { try { await signInWithEmailAndPassword(auth, String(email).trim(), password); return true; } catch (e) { throw authErr(e); } },
    async adminSendVerify() { if (auth.currentUser) await sendEmailVerification(auth.currentUser); return true; },
    async adminSync() {
      // reload picks up a freshly confirmed email; the forced token refresh is what lets the server see it
      if (auth.currentUser) { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); }
      /** @type {any} */
      const r = await call('adminSync')({});
      if (r.admin && auth.currentUser) await auth.currentUser.getIdToken(true); // pick up the new role
      return r;
    },
    async saveConfig(sec, data) { await setDoc(doc(db, 'config', sec), data); return true; },
    async resetConfig(sec) { await deleteDoc(doc(db, 'config', sec)); return true; },
    async uploadImage(blob) {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.jpg';
      await uploadBytes(sref(storage, 'exp/' + id), blob, { contentType: blob.type || 'image/jpeg', cacheControl: 'public, max-age=604800' });
      return { id, url: this.imageUrl(id) };
    },
    imageUrl(id) { return id ? `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent('exp/' + id)}?alt=media` : ''; },
    watchAllOrders(cb) { return adminWatch(query(collection(db, 'orders'), orderBy('createdMs', 'desc'), limit(60)), cb, 'orders'); },
    watchAllBookings(cb) { return adminWatch(query(collection(db, 'bookings'), orderBy('createdMs', 'desc'), limit(80)), cb, 'bookings'); },
    adminSetStatus: (kind, id, status) => call('adminSetStatus')({ kind, id, status }),
    adminScan: (code, commit) => call('adminScan')({ code, commit: !!commit }),
    adminDashboard: () => call('adminDashboard')({}),
    adminTeam: (action, d) => call('adminTeam')({ action, ...(d || {}) }),
    // A new admin has no password yet: Firebase emails them a link to set one (which also confirms their address).
    async adminInvite(email) { await sendPasswordResetEmail(auth, String(email).trim()); return true; },
  };
}
