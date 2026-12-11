// Builds two upload-ready folders (and zips) from web/dist for hosting on your own domain or any static host:
//   out/otto-website      customer app at the site root, admin panel at /admin
//   out/otto-admin-site   admin panel alone at the site root (for a separate address such as admin.example.com)
// Run: (cd web && npm run build) && node scripts/package-web.mjs
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const dist = new URL('../web/dist/', import.meta.url), out = new URL('../out/', import.meta.url);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const admin = readFileSync(new URL('admin.html', dist), 'utf8');
// --- 1. whole site ---
const site = new URL('otto-website/', out); cpSync(dist, site, { recursive: true });
mkdirSync(new URL('admin/', site));
// /admin/ is a folder on plain hosts, so its page must load the scripts, fonts and images from the site root.
writeFileSync(new URL('admin/index.html', site), admin.replace('<head>', '<head>\n<base href="/">'));
// Apache hosts (cPanel and similar): fresh pages after every upload, long cache for images and fonts.
writeFileSync(new URL('.htaccess', site), `<IfModule mod_headers.c>
  <FilesMatch "\\.(html|js)$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
  <FilesMatch "\\.(jpg|png|otf|ttf)$">
    Header set Cache-Control "public, max-age=604800"
  </FilesMatch>
</IfModule>
DirectoryIndex index.html
`);
// --- 2. admin only ---
const adm = new URL('otto-admin-site/', out); cpSync(dist, adm, { recursive: true });
writeFileSync(new URL('index.html', adm), admin); rmSync(new URL('admin.html', adm));
cpSync(new URL('.htaccess', site), new URL('.htaccess', adm));
for (const name of ['otto-website', 'otto-admin-site']) execFileSync('zip', ['-qr', `${name}.zip`, '.'], { cwd: new URL(name + '/', out) }), execFileSync('mv', [`${name}/${name}.zip`, `${name}.zip`], { cwd: out });
console.log('packaged out/otto-website.zip and out/otto-admin-site.zip');
