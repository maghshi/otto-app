// Demo backend that runs entirely in the browser (localStorage). It uses the SAME business rules as the
// real Cloud Functions (shared/logic.js), so the app behaves identically without a Firebase project.
// Used automatically when web/firebase-config.js is not filled in, or with ?mock in the address.
import * as L from '../../shared/logic.js';
import { DEFAULT_MAIN, DEFAULT_MOMENT, DEFAULT_MENU, defaultExp, SECTIONS } from '../../shared/defaults.js';
import catalogData from '../../shared/catalog.json' with { type: 'json' };

const KEY = 'otto-mock-server-v1';
const catalog = new Map(catalogData.map((i) => [i.id, i]));
let D = { users: {}, orders: [], bookings: [], seats: {}, config: {}, passOrders: {}, session: null, images: {} };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') D = Object.assign(D, s); } catch (e) { /* fresh */ }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* storage full or blocked */ } };
const clone = (o) => JSON.parse(JSON.stringify(o));
const err = (code, extra) => Object.assign(new Error(code), { code, details: extra || null });
const rid = () => Math.random().toString(36).slice(2, 12);
const no = (p) => p + '-' + String(Math.floor(1000 + Math.random() * 9000));
const later = (v) => new Promise((r) => setTimeout(() => r(v), 120));

const subs = new Set();
const emit = () => { persist(); subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); };
// Another tab (for example the admin panel) changed the demo data: reload it so both stay in step.
window.addEventListener('storage', (e) => { if (e.key !== KEY || !e.newValue) return; try { D = Object.assign(D, JSON.parse(e.newValue)); } catch (x) { return; } subs.forEach((f) => { try { f(); } catch (x) { console.error(x); } }); });
const watch = (fn) => { const f = () => fn(); subs.add(f); setTimeout(f, 0); return () => subs.delete(f); };
const cfg = (now) => ({ main: L.mainCfg(D.config.main, DEFAULT_MAIN), menu: D.config.menu || DEFAULT_MENU, exp: D.config.exp || defaultExp(now), moment: D.config.moment || DEFAULT_MOMENT });
const me = () => { if (!D.session || D.session.admin) throw err('sign_in_required'); return D.session.uid; };
const user = (uid) => { const u = D.users[uid]; if (!u) throw err('profile_missing'); return u; };
let pendingPhone = null;

export const api = {
  mode: 'mock',
  env: 'demo',
  otpHint: '123456',
  adminHint: { email: 'admin@otto.test', password: 'otto-admin' },
  pay: { mock: true },

  onAuth(cb) { return watch(() => cb(D.session ? { uid: D.session.uid, phone: D.session.phone || '', email: D.session.email || '', admin: !!D.session.admin } : null)); },
  async sendOtp(phone) { if (!L.validPhoneSA(phone)) throw err('bad_phone'); pendingPhone = L.e164SA(phone); return later(true); },
  async confirmOtp(code) {
    if (!pendingPhone) throw err('otp_expired');
    if (String(code).trim() !== '123456') throw err('bad_code');
    D.session = { uid: 'u' + pendingPhone.replace(/\D/g, ''), phone: pendingPhone }; pendingPhone = null; emit(); return later(true);
  },
  async signOut() { D.session = null; emit(); },
  async saveProfile(name) {
    const uid = me(); name = String(name || '').trim().slice(0, 60);
    if (name.length < 2) throw err('name_required');
    if (D.users[uid]) D.users[uid].name = name;
    else D.users[uid] = { name, phone: D.session.phone, memberId: 'OTTO-' + String(Math.floor(100000 + Math.random() * 900000)), stamps: 0, points: 0, freeDrinks: 0, pass: null };
    emit(); return later({ ok: true });
  },
  watchMe(cb) { return watch(() => cb(D.session && D.users[D.session.uid] ? clone(D.users[D.session.uid]) : null)); },
  watchOrders(cb) { return watch(() => cb(D.session ? clone(D.orders.filter((o) => o.uid === D.session.uid).slice(0, 20)) : [])); },
  watchBookings(cb) { return watch(() => cb(D.session ? clone(D.bookings.filter((b) => b.uid === D.session.uid).slice(0, 30)) : [])); },
  watchConfig(cb) { return watch(() => SECTIONS.forEach((s) => cb(s, D.config[s] ? clone(D.config[s]) : null, true))); },
  watchSeats(cb) { return watch(() => cb(clone(D.seats))); },

  async placeOrder(d) {
    const uid = me(), now = Date.now(), c = cfg(now), u = user(uid);
    if (d.mode === 'car' && !(d.car && d.car.model && d.car.color)) throw err('car_details_required');
    if (d.mode === 'delivery' && !(d.addr && d.addr.district && d.addr.street)) throw err('address_required');
    const q = L.quote({ cart: d.cart, catalog, main: c.main, menu: c.menu, user: u, mode: d.mode, useFree: !!d.useFree, usePts: !!d.usePts, now });
    if (!q.ok) throw err(q.error, { id: q.id });
    const card = d.pay === 'card' && q.total > 0;
    Object.assign(u, L.applyOrder(u, card ? { ...q, stamps: 0, earn: 0 } : q, c.main, now));
    const o = { id: rid(), uid, no: no('OT'), mode: d.mode, status: 0, arrived: false, lines: q.lines, sub: q.sub, pass: q.pass, free: q.free, pts: q.pts, fee: q.fee, total: q.total, stamps: q.stamps, earn: q.earn,
      car: d.mode === 'car' ? clone(d.car) : null, addr: d.mode === 'delivery' ? clone(d.addr) : null, pickup: d.pickup || 'asap', customer: { name: u.name, phone: u.phone },
      pay: { method: card ? 'card' : 'cod', status: card ? 'pending' : 'cod' }, createdMs: now };
    D.orders.unshift(o); emit();
    return later({ id: o.id, no: o.no, total: q.total, payRequired: card, amount: Math.round(q.total * 100) });
  },
  async setArrived(id) { const o = D.orders.find((x) => x.id === id && x.uid === me()); if (!o) throw err('order_not_found'); o.arrived = true; emit(); },
  async startPass() {
    const uid = me(), now = Date.now(), c = cfg(now), u = user(uid);
    if (L.passState(u.pass, now).alive) throw err('pass_already_active');
    const id = rid(); D.passOrders[id] = { uid, price: c.main.pass.price, days: c.main.pass.days, status: 'pending' }; persist();
    return later({ id, amount: Math.round(c.main.pass.price * 100), total: c.main.pass.price });
  },
  async passAction(action) {
    const now = Date.now(), u = user(me()), c = cfg(now);
    const r = action === 'pause' ? L.pausePass(u.pass, now, c.main.pass.pauses) : action === 'resume' ? L.resumePass(u.pass, now) : action === 'cancel' ? { pass: null } : { error: 'bad_action' };
    if (r.error) throw err(r.error);
    u.pass = r.pass; emit(); return later({ ok: true });
  },
  async bookExperience(d) {
    const uid = me(), now = Date.now(), c = cfg(now), u = user(uid), key = L.seatKey(d.ref, d.date);
    const q = L.bookingQuote({ exp: c.exp, ref: d.ref, date: d.date, seats: d.seats, booked: D.seats[key] || 0, now });
    if (!q.ok) throw err(q.error, { left: q.left });
    const paid = q.total > 0;
    D.seats[key] = (D.seats[key] || 0) + q.seats;
    const b = { id: rid(), uid, no: no('BK'), kind: q.type, ref: d.ref, ar: q.item.ar, en: q.item.en, date: d.date, time: q.item.time, seats: q.seats, total: q.total,
      status: paid ? 'pending' : 'confirmed', customer: { name: u.name, phone: u.phone }, pay: { method: paid ? 'card' : 'free', status: paid ? 'pending' : 'free' }, createdMs: now };
    D.bookings.unshift(b); emit();
    return later({ id: b.id, total: q.total, payRequired: paid, amount: Math.round(q.total * 100) });
  },
  async requestMoment(d) {
    const uid = me(), now = Date.now(), c = cfg(now), u = user(uid);
    const occ = (c.moment.occ || []).find((o) => o[0] === d.occ), pkg = (c.moment.pkgs || [])[Math.floor(+d.pkg)];
    if (!occ) throw err('occasion_required'); if (!pkg) throw err('package_required');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') || d.date <= L.dayKey(now)) throw err('bad_date');
    if (d.where === 'home' && !d.addr) throw err('address_required');
    const b = { id: rid(), uid, no: no('MO'), kind: 'moment', ar: 'أوتو مومنت — ' + occ[1], en: 'OTTO Moment — ' + occ[2], date: d.date, time: d.time || '17:00', pk_ar: pkg.ar, pk_en: pkg.en,
      guests: Math.floor(+d.guests) || 0, where: d.where === 'home' ? 'home' : 'otto', addr: d.addr || '', note: d.note || '', seats: 0, total: +pkg.price || 0, status: 'requested',
      customer: { name: u.name, phone: u.phone }, pay: { method: 'later', status: 'unpaid' }, createdMs: now };
    D.bookings.unshift(b); emit(); return later({ id: b.id });
  },
  async cancelBooking(id) {
    const b = D.bookings.find((x) => x.id === id && x.uid === me()); if (!b) throw err('booking_not_found');
    if (b.status !== 'cancelled') { if (b.ref && b.seats) { const k = L.seatKey(b.ref, b.date); D.seats[k] = Math.max(0, (D.seats[k] || 0) - b.seats); } b.refundDue = b.pay && b.pay.status === 'paid' ? b.total : 0; b.status = 'cancelled'; }
    emit(); return later({ ok: true });
  },

  // Payments: the demo has no gateway. mockPay stands in for "the customer paid on the Moyasar form".
  async attachPayment() { return { ok: true }; },
  async mockPay({ purpose, refId }) {
    const uid = me(), now = Date.now(), c = cfg(now), u = user(uid);
    if (purpose === 'order') { const o = D.orders.find((x) => x.id === refId && x.uid === uid); if (!o) throw err('ref_not_found');
      if (o.pay.status === 'pending') { Object.assign(u, L.applyOrder(u, { pass: 0, free: 0, pts: 0, stamps: o.stamps, earn: o.earn }, c.main, now)); o.pay.status = 'paid'; } }
    else if (purpose === 'pass') { const p = D.passOrders[refId]; if (!p || p.uid !== uid) throw err('ref_not_found'); if (p.status === 'pending') { u.pass = L.newPass(now, p.days); p.status = 'paid'; } }
    else if (purpose === 'booking') { const b = D.bookings.find((x) => x.id === refId && x.uid === uid); if (!b) throw err('ref_not_found'); if (b.pay.status === 'pending') { b.pay.status = 'paid'; b.status = 'confirmed'; } }
    else throw err('bad_purpose');
    emit(); return later({ status: 'paid', purpose, refId });
  },
  async verifyPayment() { throw err('not_available_in_demo'); },

  // Admin
  async adminSignIn(email, password) {
    if (String(email).trim().toLowerCase() !== 'admin@otto.test' || password !== 'otto-admin') throw err('bad_credentials');
    D.session = { uid: 'admin', email: 'admin@otto.test', admin: true }; emit(); return later(true);
  },
  async adminSendVerify() { return true; },
  async adminSync() { return { admin: !!(D.session && D.session.admin), reason: D.session && D.session.admin ? '' : 'not_listed' }; },
  async saveConfig(sec, data) { if (!(D.session && D.session.admin)) throw err('admin_only'); D.config[sec] = clone(data); emit(); return later(true); },
  async resetConfig(sec) { if (!(D.session && D.session.admin)) throw err('admin_only'); delete D.config[sec]; emit(); return later(true); },
  async uploadImage(blob) {
    if (!(D.session && D.session.admin)) throw err('admin_only');
    const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(err('upload_failed')); r.readAsDataURL(blob); });
    const id = 'img' + rid(); D.images[id] = url; persist(); return { id, url };
  },
  imageUrl(id) { return D.images[id] || ''; },
  watchAllOrders(cb) { return watch(() => cb(clone(D.orders.slice(0, 60)))); },
  watchAllBookings(cb) { return watch(() => cb(clone(D.bookings.slice(0, 80)))); },
  async adminSetStatus(kind, id, status) {
    if (!(D.session && D.session.admin)) throw err('admin_only');
    if (kind === 'order') { const o = D.orders.find((x) => x.id === id); if (!o) throw err('order_not_found'); o.status = status; }
    else { const b = D.bookings.find((x) => x.id === id); if (!b) throw err('booking_not_found');
      if (status === 'cancelled' && b.status !== 'cancelled' && b.ref && b.seats) { const k = L.seatKey(b.ref, b.date); D.seats[k] = Math.max(0, (D.seats[k] || 0) - b.seats); }
      b.status = status; }
    emit(); return later({ ok: true });
  },
};
