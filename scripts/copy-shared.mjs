// Cloud Functions can only deploy files inside functions/, so the shared rules are copied in before deploy.
import { cpSync, mkdirSync } from 'node:fs';
const from = new URL('../shared/', import.meta.url), to = new URL('../functions/shared/', import.meta.url);
mkdirSync(to, { recursive: true });
cpSync(from, to, { recursive: true });
console.log('shared → functions/shared');
