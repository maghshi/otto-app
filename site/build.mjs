// Builds site/dist: the OTTO website (ottoroastery.com) for Firebase Hosting.
// Copies the pages, bundles the Firestore backend, and adds it to every page ahead of the page's own scripts.
// Uses esbuild and the firebase package installed for the app in ../web (run `npm ci --prefix web` first).
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../web/package.json', import.meta.url));
const { build } = require('esbuild');
const here = new URL('./', import.meta.url), out = new URL('./dist/', here);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(new URL('./pages/', here), out, { recursive: true });
const common = { bundle: true, format: 'iife', target: 'es2020', minify: true, logLevel: 'warning', nodePaths: [new URL('../web/node_modules', here).pathname], absWorkingDir: here.pathname };
await build({ ...common, entryPoints: ['src/backend.js'], outfile: 'dist/site-backend.js' });
await build({ ...common, entryPoints: ['src/backend-admin.js'], outfile: 'dist/site-admin.js' });
const cfg = new URL('../web/firebase-config.js', here);
cpSync(existsSync(cfg) ? cfg : new URL('../web/firebase-config.example.js', here), new URL('./firebase-config.js', out));
const ver = Date.now().toString(36);
for (const f of readdirSync(out).filter((n) => n.endsWith('.html'))) {
  const bundle = f === 'admin.html' ? 'site-admin.js' : 'site-backend.js';
  let html = readFileSync(new URL(f, out), 'utf8');
  if (!html.includes('</head>')) throw new Error(f + ': no </head>');
  html = html.replace('</head>', `<script src="firebase-config.js?v=${ver}"></script>\n<script src="${bundle}?v=${ver}"></script>\n</head>`)
    .replace(/(src|href)="(defaults\.js|i18n\.js|blog\.js|qrcode\.js|shared\.css|blog\.css)"/g, `$1="$2?v=${ver}"`);
  if (f === 'admin.html') html = html.replace('</head>', '<meta name="robots" content="noindex">\n</head>');
  writeFileSync(new URL(f, out), html);
}
console.log('built site/dist');
