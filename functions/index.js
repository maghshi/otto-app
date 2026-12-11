// OTTO backend — Cloud Functions (2nd gen). Everything that touches money, loyalty balances,
// seats or roles happens here; the app can only read its own data (see firestore.rules).
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { setGlobalOptions } from 'firebase-functions/v2';
import { defineSecret, defineString } from 'firebase-functions/params';
import { logger } from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { readFileSync } from 'node:fs';
import * as L from './shared/logic.js';
import { DEFAULT_MAIN, DEFAULT_MOMENT, DEFAULT_MENU, defaultExp } from './shared/defaults.js';
import { fetchPayment } from './moyasar.js';
import { sendSms } from './sms.js';

initializeApp();
const db = getFirestore();
// Region: keep functions next to the Firestore database. Change OTTO_REGION in functions/.env if you pick another.
setGlobalOptions({ region: process.env.OTTO_REGION || 'me-central1', maxInstances: 10 });

const MOYASAR_SECRET_KEY = defineSecret('MOYASAR_SECRET_KEY');
const ADMIN_EMAILS = defineString('OTTO_ADMIN_EMAILS', { default: '' });
const PENDING_MINUTES = 30; // unpaid card orders/bookings are released after this long

const catalog = new Map(JSON.parse(readFileSync(new URL('./shared/catalog.json', import.meta.url), 'utf8')).map((i) => [i.id, i]));
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const bad = (code, extra) => new HttpsError('failed-precondition', code, extra || null);
const need = (req) => { if (!req.auth) throw new HttpsError('unauthenticated', 'sign_in_required'); return req.auth.uid; };
const needAdmin = (req) => { if (!req.auth || req.auth.token.admin !== true) throw new HttpsError('permission-denied', 'admin_only'); return req.auth.uid; };
const orderNo = (p) => p + '-' + String(Math.floor(1000 + Math.random() * 9000));

async function loadCfg(tx, now, secs) {
  const snaps = await Promise.all(secs.map((s) => (tx ? tx.get(db.doc('config/' + s)) : db.doc('config/' + s).get())));
  const raw = Object.fromEntries(secs.map((s, i) => [s, snaps[i].exists ? snaps[i].data() : null]));
  return {
    main: L.mainCfg(raw.main, DEFAULT_MAIN),
    menu: raw.menu || DEFAULT_MENU,
    exp: raw.exp || defaultExp(now),
    moment: raw.moment || DEFAULT_MOMENT,
  };
}
const userRef = (uid) => db.doc('users/' + uid);
async function getUser(tx, uid) {
  const s = await tx.get(userRef(uid));
  if (!s.exists) throw bad('profile_missing');
  return s.data();
}

// ---------- profile ----------
export const saveProfile = onCall(async (req) => {
  const uid = need(req), name = str(req.data && req.data.name, 60);
  if (name.length < 2) throw bad('name_required');
  const phone = req.auth.token.phone_number || '';
  if (!phone) throw bad('phone_required');
  await db.runTransaction(async (tx) => {
    const s = await tx.get(userRef(uid));
    if (s.exists) tx.update(userRef(uid), { name });
    else tx.set(userRef(uid), { name, phone, memberId: 'OTTO-' + String(Math.floor(100000 + Math.random() * 900000)), stamps: 0, points: 0, freeDrinks: 0, pass: null, createdAt: FieldValue.serverTimestamp() });
  });
  return { ok: true };
});

// ---------- orders ----------
export const placeOrder = onCall(async (req) => {
  const uid = need(req), d = req.data || {}, now = Date.now();
  const pay = d.pay === 'card' ? 'card' : 'cod';
  const mode = d.mode;
  const car = { model: str(d.car && d.car.model, 60), color: str(d.car && d.car.color, 40), plate: str(d.car && d.car.plate, 20) };
  const addr = { district: str(d.addr && d.addr.district, 80), street: str(d.addr && d.addr.street, 160), note: str(d.addr && d.addr.note, 200) };
  if (mode === 'car' && (!car.model || !car.color)) throw bad('car_details_required');
  if (mode === 'delivery' && (!addr.district || !addr.street)) throw bad('address_required');
  const ref = db.collection('orders').doc();
  const out = await db.runTransaction(async (tx) => {
    const cfg = await loadCfg(tx, now, ['main', 'menu']);
    const user = await getUser(tx, uid);
    const q = L.quote({ cart: d.cart, catalog, main: cfg.main, menu: cfg.menu, user, mode, useFree: !!d.useFree, usePts: !!d.usePts, now });
    if (!q.ok) throw bad(q.error, { id: q.id || null });
    const card = pay === 'card' && q.total > 0;
    // Deductions (pass cup, free drink, points) are taken now so they cannot be used twice;
    // earnings (stamps, points) are added when the order is confirmed: at once for cash, on payment for card.
    const effects = L.applyOrder(user, card ? { ...q, stamps: 0, earn: 0 } : q, cfg.main, now);
    tx.update(userRef(uid), effects);
    const order = {
      uid, no: orderNo('OT'), mode, status: 0, arrived: false, lines: q.lines,
      sub: q.sub, pass: q.pass, free: q.free, pts: q.pts, fee: q.fee, total: q.total, stamps: q.stamps, earn: q.earn,
      redeemPoints: q.pts ? cfg.main.loyalty.redeemPoints : 0, passDay: q.pass ? L.dayKey(now) : null,
      car: mode === 'car' ? car : null, addr: mode === 'delivery' ? addr : null, pickup: ['asap', '15', '30'].includes(d.pickup) ? d.pickup : 'asap',
      customer: { name: user.name, phone: user.phone },
      pay: { method: card ? 'card' : 'cod', status: card ? 'pending' : 'cod' },
      createdAt: FieldValue.serverTimestamp(), createdMs: now,
    };
    tx.set(ref, order);
    return { id: ref.id, no: order.no, total: q.total, payRequired: card, amount: Math.round(q.total * 100) };
  });
  return out;
});

export const setArrived = onCall(async (req) => {
  const uid = need(req), ref = db.doc('orders/' + str(req.data && req.data.id, 40));
  const s = await ref.get();
  if (!s.exists || s.data().uid !== uid) throw bad('order_not_found');
  await ref.update({ arrived: true, arrivedMs: Date.now() });
  return { ok: true };
});

// ---------- daily pass ----------
export const startPass = onCall(async (req) => {
  const uid = need(req), now = Date.now();
  const ref = db.collection('passOrders').doc();
  return db.runTransaction(async (tx) => {
    const cfg = await loadCfg(tx, now, ['main']);
    const user = await getUser(tx, uid);
    if (L.passState(user.pass, now).alive) throw bad('pass_already_active');
    tx.set(ref, { uid, price: cfg.main.pass.price, days: cfg.main.pass.days, status: 'pending', createdMs: now });
    return { id: ref.id, amount: Math.round(cfg.main.pass.price * 100), total: cfg.main.pass.price };
  });
});
export const passAction = onCall(async (req) => {
  const uid = need(req), action = req.data && req.data.action, now = Date.now();
  return db.runTransaction(async (tx) => {
    const cfg = await loadCfg(tx, now, ['main']);
    const user = await getUser(tx, uid);
    let r;
    if (action === 'pause') r = L.pausePass(user.pass, now, cfg.main.pass.pauses);
    else if (action === 'resume') r = L.resumePass(user.pass, now);
    else if (action === 'cancel') r = { pass: null };
    else throw bad('bad_action');
    if (r.error) throw bad(r.error);
    tx.update(userRef(uid), { pass: r.pass });
    return { ok: true };
  });
});

// ---------- experiences & OTTO Moment ----------
export const bookExperience = onCall(async (req) => {
  const uid = need(req), d = req.data || {}, now = Date.now();
  const refId = str(d.ref, 40), date = str(d.date, 10);
  const bref = db.collection('bookings').doc(), sref = db.doc('seats/' + L.seatKey(refId, date));
  return db.runTransaction(async (tx) => {
    const cfg = await loadCfg(tx, now, ['exp']);
    const user = await getUser(tx, uid);
    const ss = await tx.get(sref), booked = ss.exists ? ss.data().booked || 0 : 0;
    const q = L.bookingQuote({ exp: cfg.exp, ref: refId, date, seats: d.seats, booked, now });
    if (!q.ok) throw bad(q.error, { left: q.left == null ? null : q.left });
    const paid = q.total > 0;
    tx.set(sref, { ref: refId, date, booked: booked + q.seats }, { merge: true });
    tx.set(bref, {
      uid, no: orderNo('BK'), kind: q.type, ref: refId, ar: str(q.item.ar, 120), en: str(q.item.en, 120), date, time: str(q.item.time, 8),
      seats: q.seats, total: q.total, status: paid ? 'pending' : 'confirmed', customer: { name: user.name, phone: user.phone },
      pay: { method: paid ? 'card' : 'free', status: paid ? 'pending' : 'free' }, createdAt: FieldValue.serverTimestamp(), createdMs: now,
    });
    return { id: bref.id, total: q.total, payRequired: paid, amount: Math.round(q.total * 100) };
  });
});
export const requestMoment = onCall(async (req) => {
  const uid = need(req), d = req.data || {}, now = Date.now();
  const cfg = await loadCfg(null, now, ['moment']);
  const occ = (cfg.moment.occ || []).find((o) => o[0] === d.occ), pkg = (cfg.moment.pkgs || [])[Math.floor(+d.pkg)];
  const date = str(d.date, 10), where = d.where === 'home' ? 'home' : 'otto';
  if (!occ) throw bad('occasion_required');
  if (!pkg) throw bad('package_required');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date <= L.dayKey(now)) throw bad('bad_date');
  if (where === 'home' && !str(d.addr, 200)) throw bad('address_required');
  const us = await userRef(uid).get();
  if (!us.exists) throw bad('profile_missing');
  const ref = db.collection('bookings').doc();
  await ref.set({
    uid, no: orderNo('MO'), kind: 'moment', ar: 'أوتو مومنت — ' + occ[1], en: 'OTTO Moment — ' + occ[2], date, time: /^\d{2}:\d{2}$/.test(d.time || '') ? d.time : '17:00',
    pk_ar: str(pkg.ar, 60), pk_en: str(pkg.en, 60), guests: Math.max(0, Math.min(500, Math.floor(+d.guests) || 0)), where, addr: str(d.addr, 200), note: str(d.note, 500),
    seats: 0, total: +pkg.price || 0, status: 'requested', customer: { name: us.data().name, phone: us.data().phone },
    pay: { method: 'later', status: 'unpaid' }, createdAt: FieldValue.serverTimestamp(), createdMs: now,
  });
  return { id: ref.id };
});
async function releaseSeats(tx, b) {
  if (!b.ref || !b.seats) return;
  const sref = db.doc('seats/' + L.seatKey(b.ref, b.date)), ss = await tx.get(sref);
  if (ss.exists) tx.update(sref, { booked: Math.max(0, (ss.data().booked || 0) - b.seats) });
}
export const cancelBooking = onCall(async (req) => {
  const uid = need(req), ref = db.doc('bookings/' + str(req.data && req.data.id, 40));
  await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists || s.data().uid !== uid) throw bad('booking_not_found');
    const b = s.data();
    if (b.status === 'cancelled') return;
    await releaseSeats(tx, b);
    // A paid booking is not refunded automatically: staff refund it from the Moyasar dashboard.
    tx.update(ref, { status: 'cancelled', cancelledMs: Date.now(), refundDue: b.pay && b.pay.status === 'paid' ? b.total : 0 });
  });
  return { ok: true };
});

// ---------- payments (Moyasar) ----------
const PURPOSES = { order: 'orders', pass: 'passOrders', booking: 'bookings' };
async function pendingAmount(tx, uid, purpose, refId) {
  const col = PURPOSES[purpose];
  if (!col) throw bad('bad_purpose');
  const s = await tx.get(db.doc(col + '/' + refId));
  if (!s.exists || s.data().uid !== uid) throw bad('ref_not_found');
  const x = s.data();
  const pending = purpose === 'pass' ? x.status === 'pending' : x.pay && x.pay.status === 'pending';
  return { doc: x, ref: s.ref, pending, amount: Math.round((purpose === 'pass' ? x.price : x.total) * 100) };
}
/** Called by the app right after the payment form creates a payment, before the 3-D Secure redirect. */
export const attachPayment = onCall(async (req) => {
  const uid = need(req), d = req.data || {}, paymentId = str(d.paymentId, 64), refId = str(d.refId, 40);
  if (!/^[\w-]{8,64}$/.test(paymentId)) throw bad('bad_payment_id');
  await db.runTransaction(async (tx) => {
    const p = await pendingAmount(tx, uid, d.purpose, refId);
    if (!p.pending) throw bad('not_pending');
    const pref = db.doc('payments/' + paymentId), ps = await tx.get(pref);
    if (ps.exists && ps.data().uid !== uid) throw bad('payment_taken');
    tx.set(pref, { uid, purpose: d.purpose, refId, amount: p.amount, status: 'initiated', createdMs: Date.now() }, { merge: true });
  });
  return { ok: true };
});
/** Confirms a payment with Moyasar (never trusts the app) and completes whatever it was for. Safe to call twice. */
export const verifyPayment = onCall({ secrets: [MOYASAR_SECRET_KEY] }, async (req) => {
  const uid = need(req), paymentId = str(req.data && req.data.paymentId, 64);
  if (!/^[\w-]{8,64}$/.test(paymentId)) throw bad('bad_payment_id');
  const pref = db.doc('payments/' + paymentId), ps = await pref.get();
  if (!ps.exists || ps.data().uid !== uid) throw bad('payment_not_found');
  const rec = ps.data();
  if (rec.status === 'paid') return { status: 'paid', purpose: rec.purpose, refId: rec.refId };
  const pay = await fetchPayment(paymentId, MOYASAR_SECRET_KEY.value());
  if (pay.status !== 'paid') {
    await pref.update({ status: pay.status || 'unknown', message: str(pay.source && pay.source.message, 200) });
    return { status: pay.status || 'unknown', message: str(pay.source && pay.source.message, 200), purpose: rec.purpose, refId: rec.refId };
  }
  if (pay.amount !== rec.amount || pay.currency !== 'SAR') {
    logger.error('payment mismatch', { paymentId, expected: rec.amount, got: pay.amount, currency: pay.currency });
    await pref.update({ status: 'mismatch' });
    throw bad('payment_mismatch');
  }
  const now = Date.now();
  await db.runTransaction(async (tx) => {
    const p2 = await tx.get(pref);
    if (p2.data().status === 'paid') return;
    const target = await pendingAmount(tx, uid, rec.purpose, rec.refId);
    const user = await getUser(tx, uid);
    if (rec.purpose === 'order') {
      if (target.pending) {
        const cfg = await loadCfg(tx, now, ['main']);
        tx.update(userRef(uid), L.applyOrder(user, { pass: 0, free: 0, pts: 0, stamps: target.doc.stamps, earn: target.doc.earn }, cfg.main, now));
        tx.update(target.ref, { 'pay.status': 'paid', 'pay.paymentId': paymentId, paidMs: now });
      }
    } else if (rec.purpose === 'pass') {
      if (target.pending) {
        tx.update(userRef(uid), { pass: L.newPass(now, target.doc.days) });
        tx.update(target.ref, { status: 'paid', paymentId, paidMs: now });
      }
    } else if (rec.purpose === 'booking') {
      if (target.pending) tx.update(target.ref, { status: 'confirmed', 'pay.status': 'paid', 'pay.paymentId': paymentId, paidMs: now });
    }
    tx.update(pref, { status: 'paid', paidMs: now });
  });
  return { status: 'paid', purpose: rec.purpose, refId: rec.refId };
});

/** Releases unpaid card orders and bookings so reserved rewards and seats are not held forever. */
export const expirePending = onSchedule('every 15 minutes', async () => {
  const cutoff = Date.now() - PENDING_MINUTES * 60000;
  const [orders, bookings] = await Promise.all([
    db.collection('orders').where('pay.status', '==', 'pending').where('createdMs', '<', cutoff).limit(100).get(),
    db.collection('bookings').where('pay.status', '==', 'pending').where('createdMs', '<', cutoff).limit(100).get(),
  ]);
  for (const s of orders.docs) {
    await db.runTransaction(async (tx) => {
      const o = (await tx.get(s.ref)).data();
      if (!o || o.pay.status !== 'pending') return;
      const us = await tx.get(userRef(o.uid));
      if (us.exists) {
        const u = us.data();
        /** @type {Record<string, any>} */
        const upd = {};
        if (o.free) upd.freeDrinks = (u.freeDrinks || 0) + 1;
        if (o.pts) upd.points = (u.points || 0) + (o.redeemPoints || 0);
        if (o.pass && o.passDay && u.pass && u.pass.used && u.pass.used[o.passDay] != null) { const used = { ...u.pass.used }; delete used[o.passDay]; upd.pass = { ...u.pass, used }; }
        if (Object.keys(upd).length) tx.update(userRef(o.uid), upd);
      }
      tx.update(s.ref, { status: 'cancelled', 'pay.status': 'expired' });
    });
  }
  for (const s of bookings.docs) {
    await db.runTransaction(async (tx) => {
      const b = (await tx.get(s.ref)).data();
      if (!b || b.pay.status !== 'pending') return;
      await releaseSeats(tx, b);
      tx.update(s.ref, { status: 'cancelled', 'pay.status': 'expired' });
    });
  }
});

// ---------- admin ----------
/** Grants the admin role to a signed-in, email-verified account whose address is in OTTO_ADMIN_EMAILS. */
export const adminSync = onCall(async (req) => {
  need(req);
  const t = req.auth.token, list = ADMIN_EMAILS.value().split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const email = String(t.email || '').toLowerCase();
  if (!email || !list.includes(email)) return { admin: false, reason: 'not_listed' };
  if (!t.email_verified) return { admin: false, reason: 'verify_email' };
  if (t.admin !== true) await getAuth().setCustomUserClaims(req.auth.uid, { admin: true });
  return { admin: true, refresh: t.admin !== true };
});
// ---------- notifications ----------
// Sent from adminSetStatus (the only place an order's status moves forward) instead of a Firestore trigger:
// triggers need Eventarc in the database's region, and me-central2 does not allow it.
const ORDER_SMS = {
  car: { 2: 'أوتو: طلبك {no} جاهز. بلّغنا من التطبيق أول ما توصل ونطلعه لسيارتك.' },
  delivery: { 2: 'أوتو: طلبك {no} في الطريق لك.' },
};
async function notifyOrderStatus(before, status) {
  if (before.status === status) return;
  const tpl = (ORDER_SMS[before.mode] || {})[status];
  if (!tpl || !before.customer || !before.customer.phone) return;
  try { await sendSms(before.customer.phone, tpl.replace('{no}', before.no)); }
  catch (e) { logger.error('order status SMS failed', e); }
}

export const adminSetStatus = onCall(async (req) => {
  needAdmin(req);
  const d = req.data || {}, id = str(d.id, 40);
  if (d.kind === 'order') {
    const ok = [0, 1, 2, 3, 'cancelled'].includes(d.status);
    if (!ok) throw bad('bad_status');
    const ref = db.doc('orders/' + id), snap = await ref.get();
    if (!snap.exists) throw bad('order_not_found');
    await ref.update({ status: d.status, statusMs: Date.now() });
    await notifyOrderStatus(snap.data(), d.status);
  } else if (d.kind === 'booking') {
    if (!['confirmed', 'cancelled'].includes(d.status)) throw bad('bad_status');
    await db.runTransaction(async (tx) => {
      const ref = db.doc('bookings/' + id), s = await tx.get(ref);
      if (!s.exists) throw bad('booking_not_found');
      if (d.status === 'cancelled' && s.data().status !== 'cancelled') await releaseSeats(tx, s.data());
      tx.update(ref, { status: d.status, statusMs: Date.now() });
    });
  } else throw bad('bad_kind');
  return { ok: true };
});


