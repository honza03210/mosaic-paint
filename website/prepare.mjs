// Copies the website into ./public for Cloudflare to serve. Run the main build (npm run build, one folder up) first.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), out = path.join(import.meta.dirname, 'public');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of ['index.html', 'raster.html', 'learn.html', 'style.css', 'sw.js', 'manifest.webmanifest', 'package.json', 'fonts', 'icons']) {
  fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
}
// everything built except the Discord Activity's script, which has its own Worker
fs.cpSync(path.join(root, 'dist'), path.join(out, 'dist'), { recursive: true, filter: (f) => !path.basename(f).startsWith('activity.js') });
// html_handling "none" leaves / without a page
fs.writeFileSync(path.join(out, '_redirects'), '/ /index.html 200\n');
console.log('Copied the website to', out);
