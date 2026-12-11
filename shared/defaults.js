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
export const SECTIONS = ['main', 'banner', 'exp', 'moment', 'menu', 'app', 'theme'];
// Sections and services the admin can switch off. Everything is on until they say otherwise.
export const DEFAULT_APP = { show: {}, order: {}, moment: {} };
// Seasonal looks. The admin picks one, may adjust its colours and greeting, and can give it a date range.
export const THEMES = [
  { id: 'otto', ar: 'أوتو الأساسي', en: 'OTTO classic', primary: '#294222', accent: '#CB9650', hi: '#8F2E28', deep: '#02130d', motif: 4, greet_ar: '', greet_en: '' },
  { id: 'winter', ar: 'شتاء أوتو', en: 'OTTO Winter', primary: '#603620', accent: '#CB9650', hi: '#8F2E28', deep: '#2a170c', motif: 0, greet_ar: 'شتاء أوتو وصل', greet_en: 'OTTO Winter is here' },
  { id: 'ramadan', ar: 'رمضان', en: 'Ramadan', primary: '#1f3a4d', accent: '#D4A85A', hi: '#8F2E28', deep: '#0d1c28', motif: 5, greet_ar: 'رمضان كريم — مبارك عليكم الشهر', greet_en: 'Ramadan Kareem' },
  { id: 'eid', ar: 'العيد', en: 'Eid', primary: '#294222', accent: '#E0B15A', hi: '#A63A2E', deep: '#132417', motif: 2, greet_ar: 'عيدكم مبارك — من العايدين', greet_en: 'Eid Mubarak' },
  { id: 'founding', ar: 'يوم التأسيس', en: 'Founding Day', primary: '#5b3a1e', accent: '#C9A66B', hi: '#7a2e22', deep: '#2b1a0c', motif: 1, greet_ar: 'يوم بدينا — يوم التأسيس', greet_en: 'Saudi Founding Day' },
  { id: 'national', ar: 'اليوم الوطني', en: 'National Day', primary: '#0f5b3a', accent: '#E3D3A4', hi: '#0b3f29', deep: '#062a1b', motif: 3, greet_ar: 'اليوم الوطني السعودي — دام عزك يا وطن', greet_en: 'Saudi National Day' },
  { id: 'coffee', ar: 'اليوم العالمي للقهوة', en: 'International Coffee Day', primary: '#603620', accent: '#B0C0A3', hi: '#8F2E28', deep: '#241209', motif: 1, greet_ar: 'اليوم العالمي للقهوة — كوبك علينا نفرح فيه', greet_en: 'International Coffee Day' },
];
export const DEFAULT_THEME = { ...THEMES[0], from: '', to: '' };
export function defaultsFor(sec, now) {
  return { main: DEFAULT_MAIN, banner: DEFAULT_BANNER, moment: DEFAULT_MOMENT, menu: DEFAULT_MENU, app: DEFAULT_APP, theme: DEFAULT_THEME, exp: null }[sec] || defaultExp(now);
}
