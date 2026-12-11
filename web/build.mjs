// Builds web/dist: bundles the shared rules + backend client into one script and copies the app pages and assets.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const out = new URL('./dist/', import.meta.url);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
await build({ entryPoints: ['src/core.js'], bundle: true, format: 'iife', target: 'es2020', minify: true, outfile: 'dist/otto.core.js', logLevel: 'warning' });
cpSync(new URL('./public/', import.meta.url), out, { recursive: true });
// Version the two scripts so a new deploy is picked up at once instead of after the browser cache expires.
const ver = Date.now().toString(36);
const app = readFileSync(new URL('./src/app.html', import.meta.url), 'utf8')
  .replace('src="firebase-config.js"', `src="firebase-config.js?v=${ver}"`).replace('src="otto.core.js"', `src="otto.core.js?v=${ver}"`);
writeFileSync(new URL('./dist/index.html', import.meta.url), app);
// The admin panel is the same bundle started in admin mode, at /admin.
writeFileSync(new URL('./dist/admin.html', import.meta.url), app.replace('<!--OTTO_ADMIN_FLAG-->', '<script>window.OTTO_ADMIN=true</script>').replace('<title>OTTO</title>', '<title>OTTO Admin</title>'));
const cfg = new URL('./firebase-config.js', import.meta.url);
cpSync(existsSync(cfg) ? cfg : new URL('./firebase-config.example.js', import.meta.url), new URL('./dist/firebase-config.js', import.meta.url));
console.log('built web/dist');
