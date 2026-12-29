// Admin page: the same database interface, but only after an OTTO admin signs in.
// Admin accounts and their permissions are the ones managed in the app's admin panel (permission: content).
import { initializeApp } from 'firebase/app';
import { getAuth, onIdTokenChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getStorage, ref, uploadBytes } from 'firebase/storage';
import { makeDb } from './store.js';

const cfg = window.OTTO_CONFIG;
const app = initializeApp(cfg.firebase);
const auth = getAuth(app), fns = getFunctions(app, cfg.region || 'me-central1'), storage = getStorage(app);
const db = makeDb(app);

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const assets = {
  async upload(file) {
    const ext = EXT[file.type];
    if (!ext) throw new Error('الصورة لازم تكون PNG أو JPG أو WebP');
    if (file.size > 5 * 1024 * 1024) throw new Error('حجم الصورة أكبر من 5 ميجا');
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10) + '.' + ext;
    await uploadBytes(ref(storage, 'site/' + id), file, { contentType: file.type, cacheControl: 'public, max-age=31536000' });
    return { id, url: 'https://firebasestorage.googleapis.com/v0/b/' + cfg.firebase.storageBucket + '/o/site%2F' + id + '?alt=media' };
  },
};

window.ottoSite = { syncInstagram: async () => (await httpsCallable(fns, 'siteInstagramSync')({})).data };
let allow; const ready = new Promise((r) => { allow = r; });
window.claude = { use: async (name) => { await ready; return name === 'db' ? db : name === 'assets' ? assets : null; } };

// ---- sign-in screen ----
const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };
const css = el('style', { textContent: `
#ottoGate{position:fixed;inset:0;z-index:9999;background:#f6f5f1;display:flex;align-items:center;justify-content:center;padding:20px;font-family:Shaheen,Bahnschrift,system-ui,sans-serif;font-size:14px}
#ottoGate form{background:#fff;border:1px solid #e6e2d6;border-radius:12px;padding:26px 24px;width:min(340px,100%)}
#ottoGate .mark svg{display:block;width:72px;height:auto;fill:#0f3d2e;margin:0 0 16px}
#ottoGate h1{margin:0 0 2px;font-size:17px;font-weight:700;color:#1d2a24}
#ottoGate p{margin:0 0 14px;color:#6b756f;font-size:13px;line-height:1.6}
#ottoGate label{display:block;font-size:12px;color:#6b756f;margin:10px 0 4px}
#ottoGate input{width:100%;box-sizing:border-box;padding:8px 10px;min-height:38px;border:1px solid #e6e2d6;border-radius:8px;font:inherit;direction:ltr;text-align:left}
#ottoGate input:focus{outline:2px solid rgba(15,61,46,.25);border-color:#0f3d2e}
#ottoGate button{margin-top:16px;width:100%;min-height:38px;border:0;border-radius:8px;background:#0f3d2e;color:#fff;font:inherit;font-weight:700;cursor:pointer}
#ottoGate button[disabled]{opacity:.6;cursor:default}
#ottoGate .err{color:#8d2527;font-size:12px;min-height:18px;margin-top:8px}
#ottoOut{position:fixed;bottom:12px;inset-inline-start:12px;z-index:50;padding:6px 12px;border-radius:8px;border:1px solid #e6e2d6;background:#fff;color:#1d2a24;font:inherit;font-size:13px;cursor:pointer}
` });
let gate = null, outBtn = null;
function showGate(message) {
  if (outBtn) { outBtn.remove(); outBtn = null; }
  if (!gate) {
    const email = el('input', { type: 'email', id: 'ottoEmail', autocomplete: 'username', required: true });
    const pass = el('input', { type: 'password', id: 'ottoPass', autocomplete: 'current-password', required: true });
    const btn = el('button', { type: 'submit', textContent: 'دخول' });
    const err = el('div', { className: 'err', role: 'alert' });
    // the OTTO wordmark, when the page carries it
    const mark = el('div', { className: 'mark' });
    if (document.getElementById('ottologo')) mark.innerHTML = '<svg viewBox="0 0 618 226.28" role="img" aria-label="OTTO"><use href="#ottologo"/></svg>';
    const form = el('form', { noValidate: true },
      mark, el('h1', { textContent: 'لوحة تحكم الموقع' }),
      el('p', { textContent: 'ادخل بحساب الأدمن نفسه اللي تستخدمه في لوحة تحكم التطبيق.' }),
      el('label', { htmlFor: 'ottoEmail', textContent: 'البريد الإلكتروني' }), email,
      el('label', { htmlFor: 'ottoPass', textContent: 'كلمة المرور' }), pass, btn, err);
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = '';
      if (!email.value.trim() || !pass.value) { err.textContent = 'اكتب البريد وكلمة المرور.'; return; }
      btn.disabled = true; btn.textContent = 'لحظة…';
      try { await signInWithEmailAndPassword(auth, email.value.trim(), pass.value); pass.value = ''; }
      catch (x) { err.textContent = x && x.code === 'auth/network-request-failed' ? 'ما فيه اتصال. جرّب مرة ثانية.' : x && x.code === 'auth/too-many-requests' ? 'محاولات كثيرة. انتظر شوي وجرّب.' : 'البريد أو كلمة المرور غير صحيحة.'; }
      btn.disabled = false; btn.textContent = 'دخول';
    });
    gate = el('div', { id: 'ottoGate' }, form); gate.err = err;
    document.head.append(css); document.body.append(gate);
  }
  gate.hidden = false; gate.style.display = '';
  if (message) gate.err.textContent = message;
}
function hideGate() {
  if (gate) { gate.style.display = 'none'; }
  const leave = () => signOut(auth).then(() => location.reload());
  const own = document.getElementById('signout');   // the admin page's own button, in its side menu
  if (own) { if (own.hidden) { own.hidden = false; own.addEventListener('click', leave); } return; }
  if (!outBtn) { document.head.append(css); outBtn = el('button', { id: 'ottoOut', type: 'button', textContent: 'تسجيل خروج' }); outBtn.addEventListener('click', leave); document.body.append(outBtn); }
}
const may = (c) => c.admin === true && (c.super === true || (Array.isArray(c.perms) && c.perms.includes('content')));
let checking = false;
function boot() {
  onIdTokenChanged(auth, async (user) => {
    if (!user) { showGate(); return; }
    if (checking) return; checking = true;
    try {
      let t = await user.getIdTokenResult();
      if (!may(t.claims)) {
        // First time on this address: ask the server for this account's admin role, as the app's panel does.
        try { const r = await httpsCallable(fns, 'adminSync')({}); if (r.data && r.data.admin) t = await user.getIdTokenResult(true); else if (r.data && r.data.reason === 'verify_email') { await signOut(auth); showGate('فعّل بريد هذا الحساب أول من لوحة تحكم التطبيق، ثم ادخل هنا.'); return; } } catch (e) { /* falls through to the refusal below */ }
      }
      if (may(t.claims)) { hideGate(); allow(); }
      else { await signOut(auth); showGate('هذا الحساب ما له صلاحية على محتوى الموقع.'); }
    } finally { checking = false; }
  });
}
if (document.body) boot(); else addEventListener('DOMContentLoaded', boot);
