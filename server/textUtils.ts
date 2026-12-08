export function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&hellip;/gi, '…')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCharCode(code) : '';
    });
}

/**
 * Strips HTML, XML, markdown styling, and noisy formatting from book descriptions
 * into clean, standardized plain-text paragraphs.
 */
export function cleanMetadataDescription(raw?: string): string {
  if (!raw) return '';
  // Decode entities twice to handle double-escaped HTML like &lt;p&gt;...&lt;/p&gt;
  let text = decodeEntities(decodeEntities(String(raw)));

  text = text
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<empty-line\s*\/?>/gi, '\n\n')
    .replace(/<\/(p|div|section|article|blockquote|h[1-6]|li|tr|empty-line)>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  // Strip Markdown links, emphasis, headings, inline code, and horizontal rules
  text = text
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
    .replace(/(\*\*|__)([\s\S]*?)\1/g, '$2')
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,;:!?)]|$)/g, '$1$2')
    .replace(/(^|\s)_([^_\n]+)_(?=\s|[.,;:!?)]|$)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*([-*_]){3,}\s*$/gm, '');

  // Normalize whitespace & paragraph breaks cleanly
  text = text
    .replace(/[\u00A0\u200B\uFEFF]/g, ' ')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text;
}

/**
 * Cleans single-line metadata fields (title, author, publisher, series, tags).
 */
export function cleanSingleLineMetadata(raw?: string): string {
  if (!raw) return '';
  return cleanMetadataDescription(raw).replace(/\s*\n+\s*/g, ' ').trim();
}
