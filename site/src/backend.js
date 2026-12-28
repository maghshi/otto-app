// Public pages: read the site's content and store contact messages, blog subscriptions and visit counts.
import { initializeApp } from 'firebase/app';
import { makeDb } from './store.js';

const cfg = window.OTTO_CONFIG;
let db = null;
try { db = makeDb(initializeApp(cfg.firebase)); } catch (e) { console.error('site backend', e); }
window.claude = { use: async (name) => (name === 'db' ? db : null) };
