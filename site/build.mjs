// Builds the OTTO website for Firebase Hosting as two separate sites:
//   site/dist        the public website (ottoroastery.com) — no admin page in it
//   site/dist-admin  the website's admin panel, served from its own address
// Copies the pages, bundles the Firestore backend, and adds it to every page ahead of the page's own scripts.
// Uses esbuild and the firebase package installed for the app in ../web (run `npm ci --prefix web` first).
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../web/package.json', import.meta.url));
const { build } = require('esbuild');
const here = new URL('./', import.meta.url), out = new URL('./dist/', here), adm = new URL('./dist-admin/', here);
const { siteUrl } = JSON.parse(readFileSync(new URL('./site.config.json', here), 'utf8'));
for (const d of [out, adm]) { rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); }
cpSync(new URL('./pages/', here), out, { recursive: true });
const common = { bundle: true, format: 'iife', target: 'es2020', minify: true, logLevel: 'warning', nodePaths: [new URL('../web/node_modules', here).pathname], absWorkingDir: here.pathname };
await build({ ...common, entryPoints: ['src/backend.js'], outfile: 'dist/site-backend.js' });
await build({ ...common, entryPoints: ['src/backend-admin.js'], outfile: 'dist-admin/site-admin.js' });
const cfg = new URL('../web/firebase-config.js', here);
const cfgSrc = existsSync(cfg) ? cfg : new URL('../web/firebase-config.example.js', here);
cpSync(cfgSrc, new URL('./firebase-config.js', out)); cpSync(cfgSrc, new URL('./firebase-config.js', adm));
const ver = Date.now().toString(36);
const stamp = (html) => html.replace(/(src|href)="(defaults\.js|i18n\.js|blog\.js|qrcode\.js|shared\.css|blog\.css)"/g, `$1="$2?v=${ver}"`);
const head = (html, f, extra) => { if (!html.includes('</head>')) throw new Error(f + ': no </head>'); return html.replace('</head>', extra + '\n</head>'); };

// the admin panel: its page becomes the admin site's home page, with only the files it needs
const admin = readFileSync(new URL('admin.html', out), 'utf8');
rmSync(new URL('admin.html', out));
writeFileSync(new URL('index.html', adm), stamp(head(admin, 'admin.html',
  `<meta name="robots" content="noindex,nofollow">\n<script>window.OTTO_SITE_URL=${JSON.stringify(siteUrl)}</script>\n<script src="firebase-config.js?v=${ver}"></script>\n<script src="site-admin.js?v=${ver}"></script>`)));
for (const f of ['shared.css', 'defaults.js']) cpSync(new URL(f, out), new URL(f, adm));
for (const d of ['fonts/', 'img/']) cpSync(new URL(d, out), new URL(d, adm), { recursive: true });

for (const f of readdirSync(out).filter((n) => n.endsWith('.html'))) {
  const html = readFileSync(new URL(f, out), 'utf8');
  writeFileSync(new URL(f, out), stamp(head(html, f, `<script src="firebase-config.js?v=${ver}"></script>\n<script src="site-backend.js?v=${ver}"></script>`)));
}
console.log('built site/dist and site/dist-admin');
