// Default content used until the admin saves their own (and as the reset target).
// The experience programme, packages and their prices here are SAMPLE content — replace them from the admin panel.
import data from './defaults.data.json' with { type: 'json' };
import { dayKey, DAY } from './logic.js';

export const DEFAULT_MAIN = data.main;
export const DEFAULT_MOMENT = { pkgs: data.pkgs, occ: data.occ };
export const DEFAULT_BANNER = { slides: data.slides };
export const DEFAULT_MENU = { prices: {}, oprices: {}, avail: {} };

/** Next occurrence of a weekday (0=Sun) after today in Riyadh, plus whole weeks. */
function nextDow(now, dow, weeks) {
  const todayIso = dayKey(now), t0 = Date.parse(todayIso + 'T00:00:00Z');
  const cur = new Date(t0).getUTCDay();
  let a = (dow - cur + 7) % 7; if (a === 0) a = 7;
  return new Date(t0 + (a + (weeks || 0) * 7) * DAY).toISOString().slice(0, 10);
}
/** Sample programme with three upcoming dates per item, relative to "now". */
export function defaultExp(now) {
  const out = {};
  for (const k of Object.keys(data.exp)) {
    out[k] = data.exp[k].map(({ day, wk, ...x }) => ({ ...x, dates: [0, 1, 2].map((n) => nextDow(now, day, wk + n * data.step[k])) }));
  }
  return out;
}
export const SECTIONS = ['main', 'banner', 'exp', 'moment', 'menu'];
export function defaultsFor(sec, now) {
  return { main: DEFAULT_MAIN, banner: DEFAULT_BANNER, moment: DEFAULT_MOMENT, menu: DEFAULT_MENU, exp: null }[sec] || defaultExp(now);
}
