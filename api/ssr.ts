import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const config = {
  runtime: 'nodejs',
};

interface SSRModule {
  render: (url: string) => Promise<{
    html: string;
    head: string;
    dehydratedState: unknown;
    statusCode: number;
    lang: 'az' | 'en' | 'ru';
    redirectTo?: string;
  }>;
}

let cachedTemplate: string | null = null;
let cachedSsrModule: SSRModule | null = null;

function resolveSsrDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'api/_ssr'),
    path.resolve(process.cwd(), '.vercel/output/functions/api/ssr.func/api/_ssr'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'template.html'))) {
      return dir;
    }
  }
  return candidates[0];
}

function getTemplate(): string {
  if (cachedTemplate !== null) return cachedTemplate;
  const ssrDir = resolveSsrDir();
  const templatePath = path.join(ssrDir, 'template.html');
  cachedTemplate = fs.readFileSync(templatePath, 'utf-8');
  return cachedTemplate;
}

async function getSsrModule(): Promise<SSRModule> {
  if (cachedSsrModule !== null) return cachedSsrModule;
  const ssrDir = resolveSsrDir();
  const entryCandidates = [
    path.join(ssrDir, 'entry-server.mjs'),
    path.join(ssrDir, 'entry-server.js'),
  ];
  const entryPath = entryCandidates.find((p) => fs.existsSync(p));
  if (!entryPath) {
    throw new Error(`SSR entry bundle not found in ${ssrDir}`);
  }
  cachedSsrModule = (await import(pathToFileURL(entryPath).href)) as SSRModule;
  return cachedSsrModule;
}

function serializeStateSafely(state: unknown): string {
  return JSON.stringify(state)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function resolveRequestUrl(req: any): string {
  const rawUrl: string = req?.url || '/';
  try {
    const parsed = new URL(rawUrl, 'https://www.nexusmind.az');
    const rewrittenPath = parsed.searchParams.get('__ssr_path');
    if (rewrittenPath !== null) {
      const normalized = rewrittenPath.startsWith('/') ? rewrittenPath : `/${rewrittenPath}`;
      const forwardedParams = new URLSearchParams(parsed.searchParams);
      forwardedParams.delete('__ssr_path');
      const remainingQuery = forwardedParams.toString();
      return remainingQuery ? `${normalized}?${remainingQuery}` : normalized;
    }
    if (parsed.pathname === '/api/ssr') {
      const headerPath = req?.headers?.['x-matched-path'] || req?.headers?.['x-vercel-original-url'];
      if (typeof headerPath === 'string' && headerPath.startsWith('/')) {
        return headerPath;
      }
      return '/';
    }
    return parsed.pathname + parsed.search;
  } catch {
    return '/';
  }
}

export default async function handler(req: any, res: any) {
  const requestUrl = resolveRequestUrl(req);
  let template: string;

  try {
    template = getTemplate();
  } catch (err) {
    console.error('[SSR] Failed to read template.html:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.end('Internal Server Error');
  }

  try {
    const { render } = await getSsrModule();
    const result = await render(requestUrl);

    if (result.redirectTo && result.statusCode >= 300 && result.statusCode < 400) {
      res.statusCode = result.statusCode;
      res.setHeader('Location', result.redirectTo);
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
      return res.end();
    }

    let documentHtml = template;

    // Dynamically set <html lang="az|en|ru">
    documentHtml = documentHtml.replace(/<html\s+lang="[^"]*"/i, `<html lang="${result.lang}"`);

    // Replace placeholder <title> with collected SSR head tags (strictly 1 <title>, 1 description, etc.)
    if (result.head) {
      if (/<title>[^<]*<\/title>/i.test(documentHtml)) {
        documentHtml = documentHtml.replace(/<title>[^<]*<\/title>/i, result.head);
      } else {
        documentHtml = documentHtml.replace('</head>', `  ${result.head}\n</head>`);
      }
    }

    // Inject SSR HTML and mark #root with data-ssr="true" for hydrateRoot
    documentHtml = documentHtml.replace(
      '<div id="root"></div>',
      `<div id="root" data-ssr="true">${result.html}</div>`
    );

    // Inject dehydrated React Query state safely before closing </body>
    const stateScript = `<script>window.__REACT_QUERY_STATE__=${serializeStateSafely(result.dehydratedState)};</script>`;
    documentHtml = documentHtml.replace('</body>', `  ${stateScript}\n</body>`);

    res.statusCode = result.statusCode;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      result.statusCode === 200
        ? 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'
        : 'no-store'
    );
    return res.end(documentHtml);
  } catch (err) {
    console.error(`[SSR] Render failed for "${requestUrl}", falling back to SPA shell:`, err);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.end(template);
  }
}
