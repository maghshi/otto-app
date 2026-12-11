import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../shared/logic.js';
import { DEFAULT_MAIN, defaultExp } from '../shared/defaults.js';

const catalog = JSON.parse(readFileSync(new URL('../shared/catalog.json', import.meta.url)));
const main = L.mainCfg(null, DEFAULT_MAIN);
const NOW = Date.parse('2026-12-12T09:00:00+03:00');
const q = (o) => L.quote({ catalog, main, menu: {}, mode: 'car', now: NOW, ...o });

test('prices match the menu and totals add up', () => {
  const r = q({ cart: [{ id: 'latte-hot', qty: 2 }, { id: 'cookie', qty: 1 }] });
  assert.equal(r.ok, true); assert.equal(r.sub, 17 * 2 + 15); assert.equal(r.total, 49); assert.equal(r.stamps, 2); assert.equal(r.earn, 49);
});
test('delivery adds the fee and earns no points on it', () => {
  const r = q({ cart: [{ id: 'espresso', qty: 1 }], mode: 'delivery' });
  assert.equal(r.total, 13 + 12); assert.equal(r.earn, 13);
});
test('bean kilo keeps its 20% discount; drip option adds on', () => {
  assert.equal(q({ cart: [{ id: 'bean-sidamo', o: 1, g: 1, qty: 1 }] }).sub, 208);
  assert.equal(q({ cart: [{ id: 'drip', o: 3, qty: 1 }] }).sub, 26);
});
test('admin price override and sold-out are enforced', () => {
  assert.equal(L.quote({ catalog, main, menu: { prices: { espresso: 15 } }, mode: 'car', now: NOW, cart: [{ id: 'espresso', qty: 1 }] }).sub, 15);
  assert.equal(L.quote({ catalog, main, menu: { oprices: { 'bean-sidamo': { 1: 240 } } }, mode: 'car', now: NOW, cart: [{ id: 'bean-sidamo', o: 1, qty: 1 }] }).sub, 192);
  assert.equal(L.quote({ catalog, main, menu: { avail: { cortado: 'soldout' } }, mode: 'car', now: NOW, cart: [{ id: 'cortado', qty: 1 }] }).error, 'unavailable');
});
test('rejects tampered carts', () => {
  assert.equal(q({ cart: [] }).error, 'empty_cart');
  assert.equal(q({ cart: [{ id: 'nope', qty: 1 }] }).error, 'unknown_item');
  assert.equal(q({ cart: [{ id: 'espresso', qty: -3 }] }).error, 'bad_qty');
  assert.equal(q({ cart: [{ id: 'drip', o: 9, qty: 1 }] }).error, 'bad_option');
  assert.equal(q({ cart: [{ id: 'espresso', qty: 1 }], mode: 'teleport' }).error, 'bad_mode');
});
test('daily pass covers one coffee of the day per Riyadh day and earns no stamp for it', () => {
  const pass = L.newPass(NOW - L.DAY, 30);
  const r = q({ cart: [{ id: 'iced-cotd-large', qty: 2 }, { id: 'latte-hot', qty: 1 }], user: { pass } });
  assert.equal(r.pass, 14); assert.equal(r.total, 14 + 17); assert.equal(r.stamps, 2);
  const after = L.applyOrder({ pass }, r, main, NOW);
  assert.equal(after.pass.used[L.dayKey(NOW)], 14);
  assert.equal(q({ cart: [{ id: 'iced-cotd-large', qty: 1 }], user: { pass: after.pass } }).pass, 0);
  assert.equal(L.quote({ catalog, main, menu: {}, mode: 'car', now: NOW + L.DAY, cart: [{ id: 'iced-cotd-large', qty: 1 }], user: { pass: after.pass } }).pass, 14);
});
test('pause freezes days, resume extends the end, limit is enforced', () => {
  let pass = L.newPass(NOW, 30);
  const p1 = L.pausePass(pass, NOW + 5 * L.DAY, 1); assert.ok(p1.pass);
  assert.equal(L.passState(p1.pass, NOW + 20 * L.DAY).left, 25);
  assert.equal(q({ cart: [{ id: 'iced-cotd-large', qty: 1 }], user: { pass: p1.pass } }).pass, 0);
  const r = L.resumePass(p1.pass, NOW + 12 * L.DAY);
  assert.equal(r.pass.end, pass.end + 7 * L.DAY);
  assert.equal(L.pausePass(r.pass, NOW + 13 * L.DAY, 1).error, 'no_pauses_left');
  assert.equal(L.passState(L.newPass(NOW, 30), NOW + 31 * L.DAY).alive, false);
});
test('stamps roll into a free drink; free drink and points redeem', () => {
  const r = q({ cart: [{ id: 'latte-hot', qty: 3 }] });
  const u = L.applyOrder({ stamps: 6, points: 90 }, r, main, NOW);
  assert.deepEqual([u.stamps, u.freeDrinks, u.points], [1, 1, 90 + 51]);
  const r2 = q({ cart: [{ id: 'latte-hot', qty: 1 }, { id: 'espresso', qty: 1 }], user: u, useFree: true, usePts: true });
  assert.equal(r2.free, 17); assert.equal(r2.pts, 5); assert.equal(r2.total, 13 - 5); assert.equal(r2.stamps, 1);
  const u2 = L.applyOrder(u, r2, main, NOW);
  assert.deepEqual([u2.freeDrinks, u2.points], [0, 141 - 100 + 8]);
});
test('bookings: dates, capacity and price', () => {
  const exp = defaultExp(NOW), jazz = exp.nights[0];
  assert.equal(jazz.dates.length, 3); assert.ok(jazz.dates[0] > L.dayKey(NOW));
  const ok = L.bookingQuote({ exp, ref: 'n-jazz', date: jazz.dates[0], seats: 2, booked: 0, now: NOW });
  assert.equal(ok.total, 120);
  assert.equal(L.bookingQuote({ exp, ref: 'n-jazz', date: jazz.dates[0], seats: 2, booked: 39, now: NOW }).error, 'sold_out');
  assert.equal(L.bookingQuote({ exp, ref: 'n-jazz', date: '2026-01-01', seats: 1, booked: 0, now: NOW }).error, 'bad_date');
  assert.equal(L.bookingQuote({ exp, ref: 'n-jazz', date: jazz.dates[0], seats: 9, booked: 0, now: NOW }).error, 'bad_seats');
  assert.equal(L.bookingQuote({ exp, ref: 'x', date: jazz.dates[0], seats: 1, booked: 0, now: NOW }).error, 'unknown_experience');
});
test('Riyadh day key and phone normalisation', () => {
  assert.equal(L.dayKey(Date.parse('2026-12-11T22:30:00Z')), '2026-12-12');
  assert.equal(L.e164SA('0512345678'), '+966512345678'); assert.equal(L.e164SA('+966 51 234 5678'), '+966512345678');
  assert.equal(L.validPhoneSA('0412345678'), false);
});

test('admin switches: hidden delivery / payment / section block an order', () => {
  const cat = new Map([['a', { id: 'a', cat: 'drinks' }], ['b', { id: 'b', cat: 'beans' }]]);
  const all = L.appCfg(null);
  assert.equal(L.orderBlocked(all, { mode: 'delivery', pay: 'card', cart: [{ id: 'a' }], catalog: cat }), '');
  const noDel = L.appCfg({ order: { delivery: false } });
  assert.equal(L.orderBlocked(noDel, { mode: 'delivery', pay: 'cod', cart: [], catalog: cat }), 'mode_unavailable');
  assert.equal(L.orderBlocked(noDel, { mode: 'car', pay: 'cod', cart: [], catalog: cat }), '');
  assert.equal(L.orderBlocked(L.appCfg({ order: { card: false } }), { mode: 'car', pay: 'card', cart: [], catalog: cat }), 'pay_unavailable');
  assert.equal(L.orderBlocked(L.appCfg({ show: { store: false } }), { mode: 'car', pay: 'cod', cart: [{ id: 'b' }], catalog: cat }), 'section_unavailable');
  assert.equal(L.orderBlocked(all, { mode: 'boat', pay: 'cod', cart: [], catalog: cat }), 'mode_unavailable');
});
test('theme: only inside its dates, only with valid colours, classic means none', () => {
  const now = Date.parse('2026-12-12T09:00:00Z'), th = { id: 'winter', primary: '#603620', accent: '#CB9650', hi: '#8F2E28', deep: '#2a170c', motif: 0, greet_ar: 'x' };
  assert.equal(L.themeNow({ ...th, id: 'otto' }, now), null);
  assert.equal(L.themeNow(th, now).primary, '#603620');
  assert.equal(L.themeNow({ ...th, from: '2026-12-13' }, now), null);
  assert.equal(L.themeNow({ ...th, to: '2026-12-11' }, now), null);
  assert.equal(L.themeNow({ ...th, from: '2026-12-01', to: '2026-12-31' }, now).id, 'winter');
  assert.equal(L.themeNow({ ...th, primary: 'red;}' }, now), null);
});

test('car details: all required, plate is 1-3 letters + 1-4 digits', () => {
  const ok = L.normCar({ model: 'كامري', color: 'أبيض', letters: 'أ ب ج', digits: '١٢٣٤' });
  assert.deepEqual(ok.car, { model: 'كامري', color: 'أبيض', letters: 'أبج', digits: '1234', plate: 'أ ب ج 1234' });
  assert.equal(L.normCar({ model: 'Camry', color: 'White', letters: 'abc', digits: '7' }).car.plate, 'A B C 7');
  assert.equal(L.normCar({ model: '', color: 'White', letters: 'A', digits: '1' }).error, 'car_details_required');
  assert.equal(L.normCar({ model: 'Camry', color: 'White', letters: '', digits: '1' }).error, 'bad_plate');
  assert.equal(L.normCar({ model: 'Camry', color: 'White', letters: 'ABCD', digits: '1' }).error, 'bad_plate');
  assert.equal(L.normCar({ model: 'Camry', color: 'White', letters: 'A1', digits: '1' }).error, 'bad_plate');
  assert.equal(L.normCar({ model: 'Camry', color: 'White', letters: 'AB', digits: '12345' }).error, 'bad_plate');
  assert.equal(L.normCar({ model: 'Camry', color: 'White', letters: 'AB', digits: '' }).error, 'bad_plate');
});
