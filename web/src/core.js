// Bundled into web/dist/otto.core.js and exposed as window.OTTO for the app script.
import * as logic from '../../shared/logic.js';
import * as defaults from '../../shared/defaults.js';
import catalog from '../../shared/catalog.json' with { type: 'json' };
import { api as mockApi } from './api.mock.js';
import { makeFirebaseApi } from './api.firebase.js';
import jsQR from 'jsqr';

const W = /** @type {any} */ (window);
const cfg = W.OTTO_CONFIG || {};
const configured = !!(cfg.firebase && cfg.firebase.apiKey && !/YOUR[-_ ]/i.test(cfg.firebase.apiKey));
const forceMock = new URLSearchParams(location.search).has('mock');
/** @type {any} */
let api = mockApi;
if (configured && !forceMock) {
  try { api = makeFirebaseApi(cfg); } catch (e) { console.error('Firebase could not start — running the demo backend instead', e); }
}
W.OTTO = { logic, defaults, catalog, api, jsQR };
