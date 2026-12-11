// OTTO business rules — one implementation, used by the Cloud Functions (authoritative)
// and by the app (to show totals before the server confirms). No dependencies.

export const COTD = ['coffee-of-the-day-small', 'coffee-of-the-day-large', 'iced-cotd-small', 'iced-cotd-large'];
export const GRIND = [{ ar: 'حبوب كاملة', en: 'Whole beans' }, { ar: 'مطحون فلتر', en: 'Filter grind' }, { ar: 'مطحون إسبريسو', en: 'Espresso grind' }];
export const DAY = 864e5;
const KSA_OFFSET_MIN = 180; // Asia/Riyadh, no DST

const num = (v, d, min = 0) => (v !== '' && v != null && Number.isFinite(+v) && +v >= min ? +v : d);

/** Calendar day in Riyadh for a timestamp, as YYYY-MM-DD. The Daily Pass cup is per Riyadh day. */
export function dayKey(now) {
  const d = new Date(now + KSA_OFFSET_MIN * 60000);
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
}

/** Normalise the "main" settings document against the defaults. */
export function mainCfg(raw, def) {
  const m = raw || {}, p = m.pass || {}, l = m.loyalty || {};
  return {
    pass: { price: num(p.price, def.pass.price), days: num(p.days, def.pass.days, 1), pauses: Math.round(num(p.pauses, def.pass.pauses)) },
    loyalty: {
      stampsGoal: Math.max(1, Math.min(12, Math.round(num(l.stampsGoal, def.loyalty.stampsGoal, 1)))),
      pointsPerSar: num(l.pointsPerSar, def.loyalty.pointsPerSar),
      redeemPoints: num(l.redeemPoints, def.loyalty.redeemPoints, 1),
      redeemValue: num(l.redeemValue, def.loyalty.redeemValue),
    },
    deliveryFee: num(m.deliveryFee, def.deliveryFee),
  };
}

const optDisc = (price, o) => (o.off ? Math.round(price * (100 - o.off) / 100) : price);

/** Unit price of a catalog item (and option) after the admin's menu overrides. */
export function unitPrice(item, o, menu) {
  const pr = (menu && menu.prices) || {}, op = (menu && menu.oprices) || {};
  if (!item.options) return num(pr[item.id], item.price);
  const opt = item.options[o || 0];
  if (!opt) return null;
  if (opt.price != null) {
    const ov = (op[item.id] || {})[o || 0];
    if (ov !== '' && ov != null && Number.isFinite(+ov) && +ov >= 0) return optDisc(+ov, opt);
    return opt.sale != null ? opt.sale : optDisc(opt.price, opt);
  }
  return num(pr[item.id], item.price) + (opt.add || 0);
}
export const availability = (item, menu) => ((menu && menu.avail) || {})[item.id] || '';
export const isDrink = (item) => item.cat === 'drinks' && !/box/.test(item.id);

export function passState(pass, now) {
  if (!pass || !pass.end) return { has: false, alive: false, paused: false, on: false, left: 0 };
  const paused = !!pass.pausedAt, alive = paused || now < pass.end;
  return { has: true, alive, paused, on: alive && !paused, left: Math.max(0, Math.ceil((pass.end - (pass.pausedAt || now)) / DAY)) };
}
export const passCupAvailable = (pass, now) => passState(pass, now).on && !((pass.used || {})[dayKey(now)]);
export const newPass = (now, days) => ({ start: now, end: now + days * DAY, pausedAt: null, pausesUsed: 0, used: {} });
export function pausePass(pass, now, limit) {
  const st = passState(pass, now);
  if (!st.on) return { error: 'pass_not_running' };
  if ((pass.pausesUsed || 0) >= limit) return { error: 'no_pauses_left' };
  return { pass: { ...pass, pausedAt: now, pausesUsed: (pass.pausesUsed || 0) + 1 } };
}
export function resumePass(pass, now) {
  if (!pass || !pass.pausedAt) return { error: 'pass_not_paused' };
  return { pass: { ...pass, end: pass.end + (now - pass.pausedAt), pausedAt: null } };
}

/**
 * Price a cart. Returns { ok:false, error } or the full quote.
 * cart: [{id, o, g, qty}]   user: {stamps, points, freeDrinks, pass} (may be null for a guest preview)
 */
export function quote({ cart, catalog, main, menu, user, mode, useFree, usePts, now }) {
  const byId = catalog instanceof Map ? catalog : new Map(catalog.map((i) => [i.id, i]));
  if (!Array.isArray(cart) || !cart.length) return { ok: false, error: 'empty_cart' };
  if (cart.length > 40) return { ok: false, error: 'cart_too_large' };
  if (mode !== 'car' && mode !== 'delivery') return { ok: false, error: 'bad_mode' };
  const lines = [], units = [];
  for (const c of cart) {
    const it = byId.get(c && c.id);
    if (!it) return { ok: false, error: 'unknown_item', id: c && c.id };
    const av = availability(it, menu);
    if (av === 'hidden' || av === 'soldout') return { ok: false, error: 'unavailable', id: it.id };
    const qty = Math.floor(+c.qty);
    if (!(qty >= 1 && qty <= 20)) return { ok: false, error: 'bad_qty', id: it.id };
    const o = it.options ? Math.floor(+c.o || 0) : null;
    const unit = unitPrice(it, o, menu);
    if (unit == null) return { ok: false, error: 'bad_option', id: it.id };
    const g = it.cat === 'beans' ? Math.min(GRIND.length - 1, Math.max(0, Math.floor(+c.g || 0))) : null;
    const ol = [];
    if (it.options) ol.push(it.options[o]);
    if (g != null) ol.push(GRIND[g]);
    lines.push({ id: it.id, o, g, qty, unit, sum: unit * qty, ar: it.ar, en: it.en, opt_ar: ol.map((x) => x.ar).join(' · '), opt_en: ol.map((x) => x.en).join(' · ') });
    if (isDrink(it)) for (let k = 0; k < qty; k++) units.push({ u: unit, c: COTD.includes(it.id) });
  }
  const sub = lines.reduce((a, l) => a + l.sum, 0), nDrinks = units.length;
  const fee = mode === 'delivery' ? main.deliveryFee : 0;
  const u = user || {};
  let pass = 0;
  if (passCupAvailable(u.pass, now)) {
    const c = units.filter((x) => x.c).sort((a, b) => b.u - a.u)[0];
    if (c) { pass = c.u; units.splice(units.indexOf(c), 1); }
  }
  const canFree = (u.freeDrinks || 0) > 0 && units.length > 0;
  const free = canFree && useFree ? Math.max(...units.map((x) => x.u)) : 0;
  const canPts = (u.points || 0) >= main.loyalty.redeemPoints && sub - pass - free > 0;
  const pts = canPts && usePts ? Math.min(main.loyalty.redeemValue, sub - pass - free) : 0;
  const paid = sub - pass - free - pts;
  return {
    ok: true, lines, sub, fee, pass, free, pts, canFree, canPts, total: paid + fee,
    stamps: nDrinks - (free ? 1 : 0) - (pass ? 1 : 0), earn: Math.floor(paid * main.loyalty.pointsPerSar),
  };
}

/** Apply a confirmed order's loyalty effects to the customer record. Returns the changed fields. */
export function applyOrder(user, q, main, now) {
  let stamps = (user.stamps || 0), points = (user.points || 0), freeDrinks = (user.freeDrinks || 0);
  let pass = user.pass || null;
  if (q.pass && pass) pass = { ...pass, used: { ...(pass.used || {}), [dayKey(now)]: q.pass } };
  if (q.free) freeDrinks -= 1;
  if (q.pts) points -= main.loyalty.redeemPoints;
  stamps += q.stamps;
  while (stamps >= main.loyalty.stampsGoal) { stamps -= main.loyalty.stampsGoal; freeDrinks += 1; }
  points += q.earn;
  return { stamps, points: Math.max(0, points), freeDrinks: Math.max(0, freeDrinks), pass };
}

/** Experiences (courses / events / nights): find an item and validate a booking request. */
export function findExp(exp, ref) {
  for (const k of ['courses', 'events', 'nights']) {
    const x = ((exp && exp[k]) || []).find((e) => e && e.id === ref);
    if (x) return { type: k, item: x };
  }
  return null;
}
export const seatKey = (ref, date) => `${ref}_${date}`;
export function bookingQuote({ exp, ref, date, seats, booked, now }) {
  const f = findExp(exp, ref);
  if (!f) return { ok: false, error: 'unknown_experience' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !(f.item.dates || []).includes(date)) return { ok: false, error: 'bad_date' };
  if (date < dayKey(now)) return { ok: false, error: 'date_passed' };
  const n = Math.floor(+seats);
  if (!(n >= 1 && n <= 6)) return { ok: false, error: 'bad_seats' };
  const cap = Math.round(num(f.item.seats, 0));
  if ((booked || 0) + n > cap) return { ok: false, error: 'sold_out', left: Math.max(0, cap - (booked || 0)) };
  const price = num(f.item.price, 0);
  return { ok: true, type: f.type, item: f.item, seats: n, total: price * n };
}
export const validPhoneSA = (p) => /^(\+?966|0)?5\d{8}$/.test(String(p || '').replace(/[\s-]/g, ''));
export const e164SA = (p) => '+966' + String(p).replace(/[\s-]/g, '').replace(/^(\+?966|0)/, '');

/** What the admin has switched on or off in the app. Anything not set is on. */
export const APP_KEYS = { show: ['menu', 'store', 'loyalty', 'pass', 'courses', 'events', 'nights', 'moment'], order: ['car', 'delivery', 'cod', 'card'], moment: ['home'] };
export function appCfg(raw) {
  const out = {};
  for (const g of Object.keys(APP_KEYS)) { out[g] = {}; for (const k of APP_KEYS[g]) out[g][k] = !(raw && raw[g] && raw[g][k] === false); }
  return out;
}
/** '' when an order with this mode / payment / cart is allowed by the admin's switches, otherwise an error code. */
export function orderBlocked(app, { mode, pay, cart, catalog }) {
  if (mode !== 'car' && mode !== 'delivery') return 'mode_unavailable';
  if (!app.order[mode]) return 'mode_unavailable';
  if (!app.order[pay === 'card' ? 'card' : 'cod']) return 'pay_unavailable';
  for (const c of Array.isArray(cart) ? cart : []) {
    const it = catalog.get(c && c.id);
    if (it && !app.show[it.cat === 'beans' ? 'store' : 'menu']) return 'section_unavailable';
  }
  return '';
}
/** The theme in force right now: the admin's theme inside its date range, otherwise null (the standard OTTO look). */
export function themeNow(raw, now) {
  const hex = (v) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null);
  if (!raw || typeof raw !== 'object' || !raw.id || raw.id === 'otto') return null;
  const day = dayKey(now), ok = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (ok(raw.from) && day < raw.from) return null;
  if (ok(raw.to) && day > raw.to) return null;
  const primary = hex(raw.primary), accent = hex(raw.accent), hi = hex(raw.hi), deep = hex(raw.deep);
  if (!primary || !accent || !hi || !deep) return null;
  return { id: String(raw.id), primary, accent, hi, deep, motif: Math.abs(Math.round(+raw.motif || 0)) % 6, greet_ar: String(raw.greet_ar || '').slice(0, 80), greet_en: String(raw.greet_en || '').slice(0, 80) };
}

/**
 * Car details for car pickup: make/model, colour and the plate, all required.
 * The plate is two parts: 1–3 letters (Arabic or Latin) and 1–4 digits. Returns { car } or { error }.
 */
export function normCar(raw) {
  const c = raw || {}, model = String(c.model || '').trim().slice(0, 60), color = String(c.color || '').trim().slice(0, 40);
  const rawL = [...String(c.letters || '').replace(/\s+/g, '')], rawD = String(c.digits || '').replace(/\s+/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (!model || !color) return { error: 'car_details_required' };
  if (rawL.length < 1 || rawL.length > 3 || !rawL.every((ch) => /\p{L}/u.test(ch))) return { error: 'bad_plate' };
  if (!/^\d{1,4}$/.test(rawD)) return { error: 'bad_plate' };
  const letters = rawL.join('').toUpperCase();
  return { car: { model, color, letters, digits: rawD, plate: [...letters].join(' ') + ' ' + rawD } };
}
