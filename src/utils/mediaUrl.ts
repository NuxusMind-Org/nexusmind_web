import { API_BASE_URL } from '@/api/client';

const ABSOLUTE_OR_INLINE_URL = /^(?:https?:\/\/|\/\/|data:|blob:)/i;

export type MediaUrlInput = string | readonly (string | null | undefined)[] | null | undefined;

function encodePathSegments(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      try {
        return encodeURIComponent(decodeURIComponent(segment));
      } catch {
        return encodeURIComponent(segment);
      }
    })
    .join('/');
}

function resolveSingleMediaUrl(rawUrl: unknown): string | undefined {
  if (typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;

  if (ABSOLUTE_OR_INLINE_URL.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('/upload/') || trimmed.startsWith('upload/')) {
    const filenamePath = trimmed.replace(/^\/?upload\//, '');
    return filenamePath ? `${API_BASE_URL}/upload/${encodePathSegments(filenamePath)}` : undefined;
  }

  // Keep local Vite/public root-relative paths intact (e.g. /assets/..., /src/assets/...)
  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  const normalized = trimmed.replace(/^\.\//, '');
  const encoded = encodePathSegments(normalized);
  return encoded ? `${API_BASE_URL}/upload/${encoded}` : undefined;
}

/**
 * Resolves a backend media/image field (either a single URL string or an array of URL strings)
 * into a deduplicated list of browser-renderable URLs.
 */
export function resolveMediaUrls(rawUrl?: MediaUrlInput): string[] {
  if (!rawUrl) return [];

  if (Array.isArray(rawUrl)) {
    const seen = new Set<string>();
    const resolvedList: string[] = [];
    for (const item of rawUrl) {
      const resolved = resolveSingleMediaUrl(item);
      if (resolved && !seen.has(resolved)) {
        seen.add(resolved);
        resolvedList.push(resolved);
      }
    }
    return resolvedList;
  }

  const single = resolveSingleMediaUrl(rawUrl);
  return single ? [single] : [];
}

/**
 * Resolves a backend media/image field into a browser-renderable URL.
 *
 * - Accepts either a single URL string or an array of URL strings (returning the first valid URL).
 * - Passes through full external URLs (`http://`, `https://`, `//`), inline URIs (`data:`, `blob:`),
 *   and local Vite/public root-relative paths (`/assets/...`, `/src/assets/...`, etc.).
 * - Normalizes bare filenames (e.g. `"752f82e9-...jpg"`) and `/upload/...` paths to
 *   `${API_BASE_URL}/upload/{filename}`.
 * - Idempotent: calling `resolveMediaUrl(resolveMediaUrl(x))` returns the same URL.
 */
export function resolveMediaUrl(rawUrl?: MediaUrlInput): string | undefined {
  if (!rawUrl) return undefined;
  if (Array.isArray(rawUrl)) {
    for (const item of rawUrl) {
      const resolved = resolveSingleMediaUrl(item);
      if (resolved) return resolved;
    }
    return undefined;
  }
  return resolveSingleMediaUrl(rawUrl);
}

export function resolveMediaUrlWithFallback(
  rawUrl: MediaUrlInput,
  fallback: string
): string {
  return resolveMediaUrl(rawUrl) || fallback;
}
