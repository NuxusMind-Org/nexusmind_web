import { createContext } from 'react';
import type { LanguageCode } from '@/libs/i18n';

export interface HeadAlternateLink {
  hrefLang: string;
  href: string;
}

export interface HeadMetadata {
  lang: LanguageCode;
  title: string;
  description: string;
  keywords?: string;
  noIndex?: boolean;
  canonicalUrl: string;
  alternates: HeadAlternateLink[];
  ogSiteName: string;
  ogTitle: string;
  ogDescription: string;
  ogUrl: string;
  ogType: string;
  ogLocale: string;
  ogAlternateLocales: string[];
  ogImage: string;
  twitterCard: string;
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  jsonLd?: string;
}

export interface SSRHeadCollector {
  head: HeadMetadata | null;
}

export const SSRHeadContext = createContext<SSRHeadCollector | null>(null);

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeJsonLd(json: string): string {
  return json.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/**
 * Serializes a collected HeadMetadata snapshot into clean, deduplicated HTML head tags
 * marked with `data-nm-seo="true"` so the client reconciler can cleanly replace them on navigation.
 */
export function renderHeadMetadataToHtml(meta: HeadMetadata): string {
  const tags: string[] = [];

  tags.push(`<title>${escapeHtmlText(meta.title)}</title>`);
  tags.push(
    `<meta data-nm-seo="true" name="description" content="${escapeHtmlAttr(meta.description)}" />`
  );

  if (meta.keywords) {
    tags.push(
      `<meta data-nm-seo="true" name="keywords" content="${escapeHtmlAttr(meta.keywords)}" />`
    );
  }

  if (meta.noIndex) {
    tags.push('<meta data-nm-seo="true" name="robots" content="noindex, nofollow" />');
  }

  tags.push(
    `<link data-nm-seo="true" rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`
  );

  if (!meta.noIndex && meta.alternates.length > 0) {
    for (const alt of meta.alternates) {
      tags.push(
        `<link data-nm-seo="true" rel="alternate" hreflang="${escapeHtmlAttr(alt.hrefLang)}" href="${escapeHtmlAttr(alt.href)}" />`
      );
    }
  }

  tags.push(
    `<meta data-nm-seo="true" property="og:site_name" content="${escapeHtmlAttr(meta.ogSiteName)}" />`
  );
  tags.push(
    `<meta data-nm-seo="true" property="og:title" content="${escapeHtmlAttr(meta.ogTitle)}" />`
  );
  tags.push(
    `<meta data-nm-seo="true" property="og:description" content="${escapeHtmlAttr(meta.ogDescription)}" />`
  );
  tags.push(
    `<meta data-nm-seo="true" property="og:url" content="${escapeHtmlAttr(meta.ogUrl)}" />`
  );
  tags.push(
    `<meta data-nm-seo="true" property="og:type" content="${escapeHtmlAttr(meta.ogType)}" />`
  );
  tags.push(
    `<meta data-nm-seo="true" property="og:locale" content="${escapeHtmlAttr(meta.ogLocale)}" />`
  );

  for (const altLocale of meta.ogAlternateLocales) {
    tags.push(
      `<meta data-nm-seo="true" property="og:locale:alternate" content="${escapeHtmlAttr(altLocale)}" />`
    );
  }

  tags.push(
    `<meta data-nm-seo="true" property="og:image" content="${escapeHtmlAttr(meta.ogImage)}" />`
  );

  tags.push(
    `<meta data-nm-seo="true" name="twitter:card" content="${escapeHtmlAttr(meta.twitterCard)}" />`
  );
  tags.push(
    `<meta data-nm-seo="true" name="twitter:title" content="${escapeHtmlAttr(meta.twitterTitle)}" />`
  );
  tags.push(
    `<meta data-nm-seo="true" name="twitter:description" content="${escapeHtmlAttr(meta.twitterDescription)}" />`
  );
  tags.push(
    `<meta data-nm-seo="true" name="twitter:image" content="${escapeHtmlAttr(meta.twitterImage)}" />`
  );

  if (meta.jsonLd) {
    tags.push(
      `<script data-nm-seo="true" type="application/ld+json">${escapeJsonLd(meta.jsonLd)}</script>`
    );
  }

  return tags.join('\n  ');
}
