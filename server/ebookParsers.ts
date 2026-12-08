import crypto from 'crypto';
import JSZip from 'jszip';
import type { BookChapter } from '../src/types.ts';
import { cleanMetadataDescription, cleanSingleLineMetadata, decodeEntities } from './textUtils.ts';

export interface ParsedEbookResult {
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

function decodeXmlEntities(text: string): string {
  return decodeEntities(text);
}

function stripTags(xml: string): string {
  return cleanSingleLineMetadata(xml);
}

function extractFirstTag(xml: string, tagName: string): string {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = xml.match(re);
  return m?.[1] ? stripTags(m[1]) : '';
}

function extractAllTags(xml: string, tagName: string): string[] {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
  const results: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const cleaned = stripTags(m[1] || '');
    if (cleaned) results.push(cleaned);
  }
  return results;
}

// =========================================================================
// FictionBook2 (.fb2 / .fb2.zip) Parser
// =========================================================================
export async function parseFb2Buffer(buffer: Buffer, filename: string): Promise<ParsedEbookResult> {
  const documentHash = crypto.createHash('md5').update(buffer).digest('hex');
  let xmlBuffer = buffer;

  // Support .fb2.zip archives
  if (buffer[0] === 0x50 && buffer[1] === 0x4b) {
    const zip = await JSZip.loadAsync(buffer);
    const fb2Entry = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.fb2'));
    if (fb2Entry && zip.file(fb2Entry)) {
      xmlBuffer = await zip.file(fb2Entry)!.async('nodebuffer');
    }
  }

  // Detect encoding if windows-1251
  const headSlice = xmlBuffer.subarray(0, 200).toString('latin1');
  const isWin1251 = /encoding=["']windows-1251["']/i.test(headSlice);
  const xml = isWin1251
    ? new TextDecoder('windows-1251').decode(xmlBuffer)
    : xmlBuffer.toString('utf-8');

  const titleInfo = xml.match(/<title-info>([\s\S]*?)<\/title-info>/i)?.[1] || xml;
  const publishInfo = xml.match(/<publish-info>([\s\S]*?)<\/publish-info>/i)?.[1] || '';

  const title = extractFirstTag(titleInfo, 'book-title') || filename.replace(/\.fb2(\.zip)?$/i, '');

  const authorBlock = titleInfo.match(/<author>([\s\S]*?)<\/author>/i)?.[1] || '';
  const firstName = extractFirstTag(authorBlock, 'first-name');
  const middleName = extractFirstTag(authorBlock, 'middle-name');
  const lastName = extractFirstTag(authorBlock, 'last-name');
  const author = [firstName, middleName, lastName].filter(Boolean).join(' ') || 'Unknown Author';

  const annotationBlock = titleInfo.match(/<annotation>([\s\S]*?)<\/annotation>/i)?.[1] || '';
  const description = annotationBlock
    ? cleanMetadataDescription(annotationBlock)
    : `${title} by ${author}.`;
  const language = extractFirstTag(titleInfo, 'lang') || 'en';
  const tags = extractAllTags(titleInfo, 'genre').slice(0, 6);

  const publisher = extractFirstTag(publishInfo, 'publisher') || undefined;
  const publishedYear =
    extractFirstTag(publishInfo, 'year') || extractFirstTag(titleInfo, 'date') || undefined;
  const isbn = extractFirstTag(publishInfo, 'isbn') || undefined;

  let series: string | undefined;
  let seriesIndex: number | undefined;
  const seqMatch = titleInfo.match(/<sequence\s+([^>]+)\/?>/i);
  if (seqMatch) {
    const nameAttr = seqMatch[1].match(/name=["']([^"']+)["']/i)?.[1];
    const numAttr = seqMatch[1].match(/number=["']([^"']+)["']/i)?.[1];
    if (nameAttr) series = decodeXmlEntities(nameAttr);
    if (numAttr && !Number.isNaN(Number(numAttr))) seriesIndex = Number(numAttr);
  }

  // Extract cover image from <coverpage><image ... href="#id"/> -> <binary id="id">
  let coverBuffer: Buffer | undefined;
  let coverExt: string | undefined;
  const coverRefMatch = titleInfo.match(/<coverpage>[\s\S]*?href=["']#([^"']+)["'][\s\S]*?<\/coverpage>/i);
  if (coverRefMatch) {
    const coverId = coverRefMatch[1];
    const binRegex = new RegExp(
      `<binary[^>]*id=["']${coverId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>([\\s\\S]*?)<\\/binary>`,
      'i'
    );
    const binMatch = xml.match(binRegex);
    if (binMatch?.[1]) {
      const b64 = binMatch[1].replace(/\s+/g, '');
      coverBuffer = Buffer.from(b64, 'base64');
      coverExt = /png/i.test(binMatch[0]) ? 'png' : 'jpg';
    }
  }

  // Parse body sections into chapters
  const bodyMatch = xml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyXml = bodyMatch ? bodyMatch[1] : '';
  const sectionRegex = /<section[^>]*>([\s\S]*?)<\/section>/gi;
  const chapters: BookChapter[] = [];
  let secMatch: RegExpExecArray | null;
  let idx = 1;

  while ((secMatch = sectionRegex.exec(bodyXml)) !== null) {
    const secXml = secMatch[1];
    // Skip wrapper sections that mostly contain nested sections
    if (/<section[^>]*>/i.test(secXml) && secXml.indexOf('<p>') > secXml.indexOf('<section')) {
      continue;
    }
    const chTitleRaw = secXml.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
    const chTitle = chTitleRaw ? stripTags(chTitleRaw) : `Chapter ${idx}`;
    const bodyWithoutTitle = secXml.replace(/<title>[\s\S]*?<\/title>/i, '');
    const paragraphs = bodyWithoutTitle
      .replace(/<\/(p|subtitle|v|cite|empty-line)>/gi, '\n\n')
      .replace(/<empty-line\s*\/?>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    const cleanedContent = decodeXmlEntities(paragraphs);
    if (cleanedContent.length < 20) continue;

    chapters.push({
      id: `ch-${idx}`,
      title: chTitle || `Chapter ${idx}`,
      content: cleanedContent,
    });
    idx += 1;
    if (chapters.length >= 80) break;
  }

  if (chapters.length === 0) {
    const fallbackText = stripTags(bodyXml) || description;
    chapters.push({
      id: 'ch-1',
      title,
      content: fallbackText,
    });
  }

  const wordCount = Math.max(120, chapters.map((c) => c.content).join(' ').split(/\s+/).length);
  const pageCount = Math.max(1, Math.round(wordCount / 260));

  return {
    title,
    author,
    description,
    language: language.slice(0, 8),
    publisher,
    publishedYear,
    isbn,
    series,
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

// =========================================================================
// MOBI / PRC / AZW PalmDOC Binary Parser
// =========================================================================
function decompressPalmDoc(data: Buffer): Buffer {
  const out: number[] = [];
  let i = 0;
  while (i < data.length) {
    const byte = data[i];
    i += 1;
    if (byte === 0) {
      out.push(0);
    } else if (byte >= 1 && byte <= 8) {
      for (let k = 0; k < byte && i < data.length; k += 1) {
        out.push(data[i]);
        i += 1;
      }
    } else if (byte <= 0x7f) {
      out.push(byte);
    } else if (byte >= 0xc0) {
      out.push(0x20, byte ^ 0x80);
    } else {
      if (i >= data.length) break;
      const next = data[i];
      i += 1;
      const pair = (byte << 8) | next;
      const distance = (pair >> 3) & 0x7ff;
      const length = (pair & 0x07) + 3;
      if (distance === 0 || distance > out.length) continue;
      for (let k = 0; k < length; k += 1) {
        out.push(out[out.length - distance]);
      }
    }
  }
  return Buffer.from(out);
}

export function parseMobiBuffer(buffer: Buffer, filename: string): ParsedEbookResult {
  const documentHash = crypto.createHash('md5').update(buffer).digest('hex');
  const fallbackTitle = filename.replace(/\.(mobi|prc|azw)$/i, '');

  let title = fallbackTitle;
  let author = 'Unknown Author';
  let description = '';
  let publisher: string | undefined;
  let isbn: string | undefined;
  let tags: string[] = [];
  let coverBuffer: Buffer | undefined;
  let coverExt: string | undefined;
  const chapters: BookChapter[] = [];

  try {
    if (buffer.length > 84) {
      const pdbTitle = buffer.subarray(0, 32).toString('utf-8').replace(/\0+$/, '').trim();
      if (pdbTitle) title = pdbTitle.replace(/_/g, ' ');

      const numRecords = buffer.readUInt16BE(76);
      const recordOffsets: number[] = [];
      for (let r = 0; r < numRecords && 78 + r * 8 + 4 <= buffer.length; r += 1) {
        recordOffsets.push(buffer.readUInt32BE(78 + r * 8));
      }

      if (recordOffsets.length >= 2) {
        const rec0Start = recordOffsets[0];
        const rec0End = recordOffsets[1];
        const rec0 = buffer.subarray(rec0Start, rec0End);

        const compression = rec0.length >= 2 ? rec0.readUInt16BE(0) : 1;
        const textRecordCount = rec0.length >= 10 ? rec0.readUInt16BE(8) : 0;

        // Check MOBI header signature at offset 16
        let textEncoding = 'utf-8';
        let firstImageIndex = -1;
        if (rec0.length > 132 && rec0.subarray(16, 20).toString('ascii') === 'MOBI') {
          const mobiHeaderLen = rec0.readUInt32BE(20);
          const encodingCode = rec0.readUInt32BE(28);
          if (encodingCode === 1252) textEncoding = 'latin1';
          const fullNameOffset = rec0.readUInt32BE(84);
          const fullNameLen = rec0.readUInt32BE(88);
          if (fullNameOffset > 0 && fullNameOffset + fullNameLen <= rec0.length) {
            const parsedName = rec0
              .subarray(fullNameOffset, fullNameOffset + fullNameLen)
              .toString('utf-8')
              .replace(/\0+$/, '')
              .trim();
            if (parsedName) title = parsedName;
          }
          if (rec0.length >= 112) {
            firstImageIndex = rec0.readUInt32BE(108);
          }

          // Parse EXTH metadata block
          const exthFlags = rec0.readUInt32BE(128);
          const exthStart = 16 + mobiHeaderLen;
          if ((exthFlags & 0x40) !== 0 && exthStart + 12 <= rec0.length) {
            if (rec0.subarray(exthStart, exthStart + 4).toString('ascii') === 'EXTH') {
              const exthCount = rec0.readUInt32BE(exthStart + 8);
              let pos = exthStart + 12;
              let coverOffset = -1;
              for (let e = 0; e < exthCount && pos + 8 <= rec0.length; e += 1) {
                const recType = rec0.readUInt32BE(pos);
                const recLen = rec0.readUInt32BE(pos + 4);
                if (recLen < 8 || pos + recLen > rec0.length) break;
                const valBuf = rec0.subarray(pos + 8, pos + recLen);
                if (recType === 100) author = cleanSingleLineMetadata(valBuf.toString('utf-8')) || author;
                else if (recType === 101) publisher = cleanSingleLineMetadata(valBuf.toString('utf-8')) || publisher;
                else if (recType === 103) description = cleanMetadataDescription(valBuf.toString('utf-8'));
                else if (recType === 104) isbn = valBuf.toString('utf-8').trim();
                else if (recType === 105) tags.push(cleanSingleLineMetadata(valBuf.toString('utf-8')));
                else if (recType === 503) title = cleanSingleLineMetadata(valBuf.toString('utf-8')) || title;
                else if (recType === 201 && valBuf.length >= 4) coverOffset = valBuf.readUInt32BE(0);
                pos += recLen;
              }

              if (coverOffset >= 0 && firstImageIndex > 0) {
                const imgRecIdx = firstImageIndex + coverOffset;
                if (imgRecIdx < recordOffsets.length) {
                  const imgStart = recordOffsets[imgRecIdx];
                  const imgEnd =
                    imgRecIdx + 1 < recordOffsets.length ? recordOffsets[imgRecIdx + 1] : buffer.length;
                  const imgBuf = buffer.subarray(imgStart, imgEnd);
                  if (imgBuf.length > 64) {
                    coverBuffer = imgBuf;
                    coverExt = imgBuf[0] === 0x89 && imgBuf[1] === 0x50 ? 'png' : 'jpg';
                  }
                }
              }
            }
          }
        }

        // Decompress text records
        const textChunks: Buffer[] = [];
        const maxTextRec = Math.min(textRecordCount, recordOffsets.length - 1, 220);
        for (let t = 1; t <= maxTextRec; t += 1) {
          const start = recordOffsets[t];
          const end = t + 1 < recordOffsets.length ? recordOffsets[t + 1] : buffer.length;
          if (end <= start) continue;
          const slice = buffer.subarray(start, end);
          if (compression === 2) {
            textChunks.push(decompressPalmDoc(slice));
          } else if (compression === 1) {
            textChunks.push(slice);
          }
        }

        if (textChunks.length > 0) {
          const fullHtml = Buffer.concat(textChunks).toString(textEncoding === 'latin1' ? 'latin1' : 'utf-8');
          const cleanText = decodeXmlEntities(
            fullHtml
              .replace(/<script[\s\S]*?<\/script>/gi, '')
              .replace(/<style[\s\S]*?<\/style>/gi, '')
              .replace(/<\/(p|div|h1|h2|h3|h4|li|blockquote)>/gi, '\n\n')
              .replace(/<mbp:pagebreak\s*\/?>/gi, '\n\n---PAGEBREAK---\n\n')
              .replace(/<br\s*\/?>/gi, '\n')
              .replace(/<[^>]+>/g, '')
              .replace(/\n{3,}/g, '\n\n')
              .trim()
          );

          const sections = cleanText
            .split('---PAGEBREAK---')
            .map((s) => s.trim())
            .filter((s) => s.length > 60);

          if (sections.length > 1) {
            sections.slice(0, 60).forEach((sec, idx) => {
              const firstLine = sec.split('\n')[0]?.trim() || '';
              const chTitle =
                firstLine.length > 3 && firstLine.length < 80 ? firstLine : `Section ${idx + 1}`;
              chapters.push({
                id: `ch-${idx + 1}`,
                title: chTitle,
                content: sec,
              });
            });
          } else if (cleanText.length > 40) {
            // Split long text into ~2500-char readable chapters
            const chunkSize = 2600;
            let pos = 0;
            let chIdx = 1;
            while (pos < cleanText.length && chIdx <= 40) {
              let end = Math.min(cleanText.length, pos + chunkSize);
              if (end < cleanText.length) {
                const nl = cleanText.indexOf('\n\n', end);
                if (nl !== -1 && nl - end < 400) end = nl;
              }
              chapters.push({
                id: `ch-${chIdx}`,
                title: chIdx === 1 ? title : `Part ${chIdx}`,
                content: cleanText.slice(pos, end).trim(),
              });
              pos = end;
              chIdx += 1;
            }
          }
        }
      }
    }
  } catch {
    // Fallback gracefully to metadata-only record
  }

  if (chapters.length === 0) {
    chapters.push({
      id: 'ch-1',
      title,
      content:
        description ||
        `${title} by ${author}. Imported into Books as MOBI (${Math.round(buffer.length / 1024)} KB).`,
    });
  }

  tags = tags.filter(Boolean).slice(0, 6);
  const wordCount = Math.max(120, chapters.map((c) => c.content).join(' ').split(/\s+/).length);
  const pageCount = Math.max(1, Math.round(wordCount / 260));

  return {
    title,
    author,
    description: description || `${title} by ${author}.`,
    language: 'en',
    publisher,
    isbn,
    tags,
    chapters,
    wordCount,
    pageCount,
    documentHash,
    coverBuffer,
    coverExt,
  };
}

// =========================================================================
// PDF Metadata & Page Count Extractor
// =========================================================================
export function parsePdfBuffer(buffer: Buffer, filename: string): ParsedEbookResult {
  const documentHash = crypto.createHash('md5').update(buffer).digest('hex');
  const headAndTail = `${buffer.subarray(0, 32768).toString('latin1')}\n${buffer
    .subarray(Math.max(0, buffer.length - 32768))
    .toString('latin1')}`;

  const fallbackTitle = filename.replace(/\.pdf$/i, '');
  const titleMatch = headAndTail.match(/\/Title\s*\(([^()]{2,120})\)/);
  const authorMatch = headAndTail.match(/\/Author\s*\(([^()]{2,100})\)/);
  const countMatch = headAndTail.match(/\/Type\s*\/Pages[\s\S]{0,120}?\/Count\s+(\d+)/);

  const title = titleMatch ? titleMatch[1].replace(/\\([()\\])/g, '$1').trim() : fallbackTitle;
  const author = authorMatch ? authorMatch[1].replace(/\\([()\\])/g, '$1').trim() : 'Unknown Author';
  const pageCount = countMatch
    ? Math.max(1, Number(countMatch[1]))
    : Math.max(8, Math.round(buffer.length / 5120));

  return {
    title,
    author,
    description: `${title} — PDF document (${pageCount} pages).`,
    language: 'en',
    tags: ['PDF'],
    chapters: [
      {
        id: 'ch-1',
        title,
        content: `${title} by ${author}. Stored as native PDF in Books.`,
      },
    ],
    wordCount: pageCount * 260,
    pageCount,
    documentHash,
  };
}
