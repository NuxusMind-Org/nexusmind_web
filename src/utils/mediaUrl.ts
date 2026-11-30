import { API_BASE_URL } from '@/api/client';

const ABSOLUTE_OR_INLINE_URL = /^(?:https?:\/\/|\/\/|data:|blob:)/i;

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

/**
 * Resolves a backend media/image field into a browser-renderable URL.
 *
 * - Passes through full external URLs (`http://`, `https://`, `//`), inline URIs (`data:`, `blob:`),
 *   and local Vite/public root-relative paths (`/assets/...`, `/src/assets/...`, etc.).
 * - Normalizes bare filenames (e.g. `"752f82e9-...jpg"`) and `/upload/...` paths to
 *   `${API_BASE_URL}/upload/{filename}`.
 * - Idempotent: calling `resolveMediaUrl(resolveMediaUrl(x))` returns the same URL.
 */
export function resolveMediaUrl(rawUrl?: string | null): string | undefined {
  if (!rawUrl) return undefined;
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

export function resolveMediaUrlWithFallback(
  rawUrl: string | null | undefined,
  fallback: string
): string {
  return resolveMediaUrl(rawUrl) || fallback;
}
