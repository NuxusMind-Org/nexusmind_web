import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const PORT = Number(process.env.PORT || 4173);
const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const ssrDir = path.join(rootDir, 'api', '_ssr');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon',
};

const SSR_ROUTE_PATTERNS = [
  /^\/(az|en|ru)(\/.*)?$/i,
  /^\/$/,
  /^\/about$/,
  /^\/faq$/,
  /^\/terms$/,
  /^\/privacy-policy$/,
  /^\/experts(\/[^/]+)?$/,
  /^\/psychologist\/[^/]+$/,
  /^\/blog(\/[^/]+)?$/,
  /^\/news(\/[^/]+)?$/,
  /^\/gallery$/,
  /^\/trainings$/,
];

function isPublicSsrRoute(pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return SSR_ROUTE_PATTERNS.some((re) => re.test(clean));
}

function serializeStateSafely(state) {
  return JSON.stringify(state)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

const template = fs.readFileSync(path.join(ssrDir, 'template.html'), 'utf-8');
const ssrEntryPath = fs.existsSync(path.join(ssrDir, 'entry-server.mjs'))
  ? path.join(ssrDir, 'entry-server.mjs')
  : path.join(ssrDir, 'entry-server.js');
const { render } = await import(pathToFileURL(ssrEntryPath).href);

const server = http.createServer(async (req, res) => {
  const rawUrl = req.url || '/';
  const parsed = new URL(rawUrl, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(parsed.pathname);

  // 1. Serve static files from dist/ if they exist (excluding root /)
  if (pathname !== '/') {
    const filePath = path.join(distDir, pathname);
    if (filePath.startsWith(distDir) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
  }

  // 2. Render localized & legacy public SEO routes via SSR
  if (isPublicSsrRoute(pathname)) {
    try {
      const result = await render(parsed.pathname + parsed.search);
      if (result.redirectTo && result.statusCode >= 300 && result.statusCode < 400) {
        res.writeHead(result.statusCode, { Location: result.redirectTo });
        res.end();
        return;
      }

      let html = template.replace(/<html\s+lang="[^"]*"/i, `<html lang="${result.lang}"`);
      if (result.head) {
        html = /<title>[^<]*<\/title>/i.test(html)
          ? html.replace(/<title>[^<]*<\/title>/i, result.head)
          : html.replace('</head>', `  ${result.head}\n</head>`);
      }
      html = html.replace(
        '<div id="root"></div>',
        `<div id="root" data-ssr="true">${result.html}</div>`
      );
      const stateScript = `<script>window.__REACT_QUERY_STATE__=${serializeStateSafely(result.dehydratedState)};</script>`;
      html = html.replace('</body>', `  ${stateScript}\n</body>`);

      res.writeHead(result.statusCode, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    } catch (err) {
      console.error(`[preview-ssr] SSR error on ${rawUrl}:`, err);
    }
  }

  // 3. Fallback SPA shell for private/auth/payment routes
  const appHtmlPath = path.join(distDir, 'app.html');
  const fallbackHtml = fs.existsSync(appHtmlPath)
    ? fs.readFileSync(appHtmlPath, 'utf-8')
    : template;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(fallbackHtml);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[preview-ssr] SSR preview server running at http://localhost:${PORT}`);
});
