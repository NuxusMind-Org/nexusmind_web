import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const ssrDir = path.join(rootDir, 'api', '_ssr');
const distIndex = path.join(distDir, 'index.html');
const distAppHtml = path.join(distDir, 'app.html');
const ssrTemplate = path.join(ssrDir, 'template.html');

if (!fs.existsSync(distIndex)) {
  throw new Error(`[postbuild-ssr] Expected client HTML at ${distIndex}`);
}

fs.mkdirSync(ssrDir, { recursive: true });
fs.copyFileSync(distIndex, ssrTemplate);

// Rename dist/index.html -> dist/app.html so Vercel's filesystem check does NOT
// bypass the `/` rewrite to `/api/ssr`, while authenticated SPA routes still serve /app.html.
fs.renameSync(distIndex, distAppHtml);

console.log('[postbuild-ssr] Prepared api/_ssr/template.html and dist/app.html');
