import crypto from 'crypto';
import JSZip from 'jszip';
import type { Book, BookChapter } from '../src/types.ts';
import { cleanMetadataDescription, cleanSingleLineMetadata, decodeEntities } from './textUtils.ts';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function decodeHtmlEntities(text: string): string {
  return decodeEntities(text);
}

function extractTagText(xml: string, tagRegex: RegExp): string {
  const match = xml.match(tagRegex);
  if (!match || !match[1]) return '';
  return cleanSingleLineMetadata(match[1]);
}

function extractAllTagTexts(xml: string, tagRegex: RegExp): string[] {
  const results: string[] = [];
  let m: RegExpExecArray | null;
  const regex = new RegExp(tagRegex.source, tagRegex.flags.includes('g') ? tagRegex.flags : `${tagRegex.flags}g`);
  while ((m = regex.exec(xml)) !== null) {
    const cleaned = cleanSingleLineMetadata(m[1] || '');
    if (cleaned) results.push(cleaned);
  }
  return results;
}

function htmlToReadableText(html: string): { title: string; content: string } {
  const titleMatch = html.match(/<(?:title|h1|h2)[^>]*>([\s\S]*?)<\/(?:title|h1|h2)>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, '').trim()) : '';

  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch ? bodyMatch[1] : html;

  const cleaned = body
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|blockquote)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    title,
    content: decodeHtmlEntities(cleaned),
  };
}

function resolveZipPath(baseDir: string, href: string): string {
  const cleanHref = decodeURIComponent(href.split('#')[0]);
  if (!baseDir) return cleanHref.replace(/^\/+/, '');
  const parts = `${baseDir}/${cleanHref}`.split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') resolved.pop();
    else resolved.push(part);
  }
  return resolved.join('/');
}

export interface ParsedEpubResult {
  title: string;
  author: string;
  description: string;
  language: string;
  publisher?: string;
  publishedYear?: string;
  isbn?: string;
  series?: string;
  seriesIndex?: number;
  tags: string[];
  chapters: BookChapter[];
  wordCount: number;
  pageCount: number;
  documentHash: string;
  coverBuffer?: Buffer;
  coverExt?: string;
}

export async function parseEpubBuffer(buffer: Buffer, filename: string): Promise<ParsedEpubResult> {
  const zip = await JSZip.loadAsync(buffer);
  const documentHash = crypto.createHash('md5').update(buffer).digest('hex');

  const containerXmlFile = zip.file('META-INF/container.xml');
  let opfPath = '';
  if (containerXmlFile) {
    const containerXml = await containerXmlFile.async('string');
    const rootfileMatch = containerXml.match(/full-path=["']([^"']+)["']/i);
    if (rootfileMatch) opfPath = rootfileMatch[1];
  }
  if (!opfPath) {
    const opfCandidate = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.opf'));
    opfPath = opfCandidate || '';
  }

  let title = filename.replace(/\.epub$/i, '');
  let author = 'Unknown Author';
  let description = '';
  let language = 'en';
  let publisher = '';
  let publishedYear = '';
  let isbn = '';
  let series = '';
  let seriesIndex: number | undefined;
  let tags: string[] = [];
  const chapters: BookChapter[] = [];
  let coverBuffer: Buffer | undefined;
  let coverExt: string | undefined;

  if (opfPath && zip.file(opfPath)) {
    const opfXml = await zip.file(opfPath)!.async('string');
    const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';

    const parsedTitle = extractTagText(opfXml, /<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i);
    if (parsedTitle) title = parsedTitle;

    const parsedAuthor = extractTagText(opfXml, /<dc:creator[^>]*>([\s\S]*?)<\/dc:creator>/i);
    if (parsedAuthor) author = parsedAuthor;

    const descMatch = opfXml.match(/<dc:description[^>]*>([\s\S]*?)<\/dc:description>/i);
    description = descMatch?.[1] ? cleanMetadataDescription(descMatch[1]) : '';
    const parsedLang = extractTagText(opfXml, /<dc:language[^>]*>([\s\S]*?)<\/dc:language>/i);
    if (parsedLang) language = parsedLang.slice(0, 8);

    publisher = extractTagText(opfXml, /<dc:publisher[^>]*>([\s\S]*?)<\/dc:publisher>/i);
    const dateText = extractTagText(opfXml, /<dc:date[^>]*>([\s\S]*?)<\/dc:date>/i);
    if (dateText) {
      const yearMatch = dateText.match(/\d{4}/);
      publishedYear = yearMatch ? yearMatch[0] : dateText;
    }

    const identifiers = extractAllTagTexts(opfXml, /<dc:identifier[^>]*>([\s\S]*?)<\/dc:identifier>/i);
    for (const ident of identifiers) {
      const clean = ident.replace(/^urn:isbn:/i, '').replace(/[-\s]/g, '');
      if (/^(?:97[89])?\d{9}[\dX]$/i.test(clean)) {
        isbn = clean;
        break;
      }
    }

    const seriesMatch = opfXml.match(/<meta[^>]+name=["']calibre:series["'][^>]+content=["']([^"']+)["']/i);
    if (seriesMatch) series = cleanSingleLineMetadata(seriesMatch[1]);
    const seriesIdxMatch = opfXml.match(/<meta[^>]+name=["']calibre:series_index["'][^>]+content=["']([^"']+)["']/i);
    if (seriesIdxMatch) {
      const parsedIdx = Number(seriesIdxMatch[1]);
      if (!Number.isNaN(parsedIdx)) seriesIndex = parsedIdx;
    }

    tags = extractAllTagTexts(opfXml, /<dc:subject[^>]*>([\s\S]*?)<\/dc:subject>/i).slice(0, 6);

    // Parse manifest items
    const manifestMap = new Map<string, { href: string; mediaType: string; properties: string }>();
    const itemRegex = /<item\s+([^>]+?)\/?>/gi;
    let itemMatch: RegExpExecArray | null;
    while ((itemMatch = itemRegex.exec(opfXml)) !== null) {
      const attrs = itemMatch[1];
      const id = attrs.match(/id=["']([^"']+)["']/i)?.[1] || '';
      const href = attrs.match(/href=["']([^"']+)["']/i)?.[1] || '';
      const mediaType = attrs.match(/media-type=["']([^"']+)["']/i)?.[1] || '';
      const properties = attrs.match(/properties=["']([^"']+)["']/i)?.[1] || '';
      if (id && href) {
        manifestMap.set(id, { href, mediaType, properties });
      }
    }

    // Locate cover image
    const coverMetaId =
      opfXml.match(/<meta[^>]+name=["']cover["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
      opfXml.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']cover["']/i)?.[1];

    let coverHref = '';
    if (coverMetaId && manifestMap.has(coverMetaId)) {
      coverHref = manifestMap.get(coverMetaId)!.href;
    }
    if (!coverHref) {
      for (const [, item] of manifestMap) {
        if (item.properties.includes('cover-image') || (item.mediaType.startsWith('image/') && /cover/i.test(item.href))) {
          coverHref = item.href;
          break;
        }
      }
    }
    if (coverHref) {
      const resolvedCover = resolveZipPath(opfDir, coverHref);
      const coverFile = zip.file(resolvedCover);
      if (coverFile) {
        coverBuffer = await coverFile.async('nodebuffer');
        const extMatch = resolvedCover.match(/\.([a-z0-9]+)$/i);
        coverExt = extMatch ? extMatch[1].toLowerCase() : 'jpg';
      }
    }

    // Parse spine chapters
    const spineIds: string[] = [];
    const itemRefRegex = /<itemref\s+[^>]*idref=["']([^"']+)["'][^>]*\/?>/gi;
    let refMatch: RegExpExecArray | null;
    while ((refMatch = itemRefRegex.exec(opfXml)) !== null) {
      spineIds.push(refMatch[1]);
    }

    let chapterIdx = 1;
    for (const idref of spineIds) {
      const item = manifestMap.get(idref);
      if (!item) continue;
      if (!item.mediaType.includes('html') && !item.href.match(/\.(x?html?)$/i)) continue;
      const resolvedChapter = resolveZipPath(opfDir, item.href);
      const chapFile = zip.file(resolvedChapter);
      if (!chapFile) continue;
      const rawHtml = await chapFile.async('string');
      const { title: chTitle, content } = htmlToReadableText(rawHtml);
      if (content.length < 30) continue;
      chapters.push({
        id: `ch-${chapterIdx}`,
        title: chTitle || `Chapter ${chapterIdx}`,
        content,
      });
      chapterIdx += 1;
      if (chapters.length >= 60) break;
    }
  }

  if (chapters.length === 0) {
    chapters.push({
      id: 'ch-1',
      title: title || 'Document Content',
      content:
        description ||
        `${title} by ${author}. Imported into Books. Use the Web Reader or download the updated EPUB via OPDS.`,
    });
  }

  const totalText = chapters.map((c) => c.content).join(' ');
  const wordCount = Math.max(120, totalText.split(/\s+/).filter(Boolean).length);
  const pageCount = Math.max(1, Math.round(wordCount / 260));

  return {
    title,
    author,
    description: description || `${title} by ${author}.`,
    language,
    publisher: publisher || undefined,
    publishedYear: publishedYear || undefined,
    isbn: isbn || undefined,
    series: series || undefined,
    seriesIndex,
    tags,
    chapters,
    wordCount,
    pageCount,
    documentHash,
    coverBuffer,
    coverExt,
  };
}

export async function buildEpubBuffer(
  book: Book,
  coverBuffer?: Buffer,
  existingEpubBuffer?: Buffer
): Promise<Buffer> {
  if (existingEpubBuffer) {
    const zip = await JSZip.loadAsync(existingEpubBuffer);
    const opfPath = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.opf'));
    if (opfPath && zip.file(opfPath)) {
      let opfXml = await zip.file(opfPath)!.async('string');
      const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';

      const replaceOrInsertMeta = (tag: string, value: string | undefined) => {
        if (!value) return;
        const regex = new RegExp(`<${tag}[^>]*>[\\s\\S]*?<\\/${tag}>`, 'i');
        const replacement = `<${tag}>${escapeXml(value)}</${tag}>`;
        if (regex.test(opfXml)) {
          opfXml = opfXml.replace(regex, replacement);
        } else {
          opfXml = opfXml.replace(/<\/metadata>/i, `  ${replacement}\n  </metadata>`);
        }
      };

      replaceOrInsertMeta('dc:title', book.title);
      replaceOrInsertMeta('dc:creator', book.author);
      replaceOrInsertMeta('dc:description', book.description);
      replaceOrInsertMeta('dc:language', book.language || 'en');
      replaceOrInsertMeta('dc:publisher', book.publisher);
      if (book.isbn) {
        replaceOrInsertMeta('dc:identifier', `urn:isbn:${book.isbn}`);
      }

      if (coverBuffer) {
        const coverTarget = opfDir ? `${opfDir}/bookheaven-cover.jpg` : 'bookheaven-cover.jpg';
        zip.file(coverTarget, coverBuffer);
        if (!/id=["']bookheaven-cover["']/i.test(opfXml)) {
          opfXml = opfXml.replace(
            /<manifest>/i,
            `<manifest>\n    <item id="bookheaven-cover" href="bookheaven-cover.jpg" media-type="image/jpeg" properties="cover-image"/>`
          );
        }
        if (/<meta[^>]+name=["']cover["']/i.test(opfXml)) {
          opfXml = opfXml.replace(
            /<meta[^>]+name=["']cover["'][^>]*\/?>/i,
            `<meta name="cover" content="bookheaven-cover"/>`
          );
        } else {
          opfXml = opfXml.replace(
            /<\/metadata>/i,
            `  <meta name="cover" content="bookheaven-cover"/>\n  </metadata>`
          );
        }
      }

      zip.file(opfPath, opfXml);
      return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    }
  }

  // Generate fresh valid EPUB 3 archive with current metadata & cover
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const manifestItems: string[] = [
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
  ];
  const spineItems: string[] = [];

  if (coverBuffer) {
    zip.file('OEBPS/cover.jpg', coverBuffer);
    manifestItems.push(
      `<item id="cover-img" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/>`
    );
  }

  const navLinks: string[] = [];
  book.chapters.forEach((chapter, index) => {
    const fileName = `chapter-${index + 1}.xhtml`;
    const paragraphs = chapter.content
      .split(/\n\s*\n/)
      .map((p) => `<p>${escapeXml(p.trim())}</p>`)
      .join('\n    ');

    zip.file(
      `OEBPS/${fileName}`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(book.language || 'en')}">
<head>
  <title>${escapeXml(chapter.title)}</title>
  <meta charset="utf-8"/>
</head>
<body>
  <h1>${escapeXml(chapter.title)}</h1>
  ${paragraphs}
</body>
</html>`
    );
    manifestItems.push(`<item id="ch-${index + 1}" href="${fileName}" media-type="application/xhtml+xml"/>`);
    spineItems.push(`<itemref idref="ch-${index + 1}"/>`);
    navLinks.push(`<li><a href="${fileName}">${escapeXml(chapter.title)}</a></li>`);
  });

  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Table of Contents</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>${escapeXml(book.title)}</h1>
    <ol>
      ${navLinks.join('\n      ')}
    </ol>
  </nav>
</body>
</html>`
  );

  const subjectsXml = book.tags.map((tag) => `<dc:subject>${escapeXml(tag)}</dc:subject>`).join('\n    ');
  const seriesXml = book.series
    ? `<meta name="calibre:series" content="${escapeXml(book.series)}"/>
    <meta name="calibre:series_index" content="${book.seriesIndex ?? 1}"/>`
    : '';

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${escapeXml(book.isbn ? `urn:isbn:${book.isbn}` : `urn:uuid:${book.id}`)}</dc:identifier>
    <dc:title>${escapeXml(book.title)}</dc:title>
    <dc:creator>${escapeXml(book.author)}</dc:creator>
    <dc:language>${escapeXml(book.language || 'en')}</dc:language>
    <dc:description>${escapeXml(book.description)}</dc:description>
    ${book.publisher ? `<dc:publisher>${escapeXml(book.publisher)}</dc:publisher>` : ''}
    ${book.publishedYear ? `<dc:date>${escapeXml(book.publishedYear)}</dc:date>` : ''}
    ${subjectsXml}
    ${seriesXml}
    ${coverBuffer ? '<meta name="cover" content="cover-img"/>' : ''}
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine>
    ${spineItems.join('\n    ')}
  </spine>
</package>`
  );

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
