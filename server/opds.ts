import type { Book, LibrarySnapshot } from '../src/types.ts';

function xmlEscape(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildBookEntry(book: Book, baseUrl: string): string {
  const mime = book.format === 'PDF' ? 'application/pdf' : 'application/epub+zip';
  const coverLink = book.coverUrl
    ? `<link rel="http://opds-spec.org/image" href="${xmlEscape(`${baseUrl}${book.coverUrl.startsWith('/') ? '' : '/'}${book.coverUrl}`)}" type="image/jpeg"/>
    <link rel="http://opds-spec.org/image/thumbnail" href="${xmlEscape(`${baseUrl}${book.coverUrl.startsWith('/') ? '' : '/'}${book.coverUrl}`)}" type="image/jpeg"/>`
    : '';
  const categories = book.tags
    .map((tag) => `<category term="${xmlEscape(tag)}" label="${xmlEscape(tag)}"/>`)
    .join('\n    ');

  return `  <entry>
    <id>urn:bookheaven:book:${xmlEscape(book.id)}</id>
    <title>${xmlEscape(book.title)}</title>
    <author>
      <name>${xmlEscape(book.author)}</name>
    </author>
    <updated>${xmlEscape(book.updatedAt)}</updated>
    <summary type="text">${xmlEscape(book.description)}</summary>
    ${book.language ? `<dcterms:language>${xmlEscape(book.language)}</dcterms:language>` : ''}
    ${book.publisher ? `<dcterms:publisher>${xmlEscape(book.publisher)}</dcterms:publisher>` : ''}
    ${categories}
    ${coverLink}
    <link rel="http://opds-spec.org/acquisition" href="${xmlEscape(`${baseUrl}/api/books/${book.id}/download`)}" type="${mime}"/>
  </entry>`;
}

export function renderOpdsRootFeed(snapshot: LibrarySnapshot, baseUrl: string): string {
  const now = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:opds="http://opds-spec.org/2010/catalog">
  <id>urn:bookheaven:root</id>
  <title>${xmlEscape(snapshot.serverConfig.libraryTitle)}</title>
  <updated>${now}</updated>
  <author>
    <name>Books Server</name>
  </author>
  <link rel="self" href="${xmlEscape(`${baseUrl}/opds/v1`)}" type="application/atom+xml;profile=opds-catalog;kind=navigation"/>
  <link rel="start" href="${xmlEscape(`${baseUrl}/opds/v1`)}" type="application/atom+xml;profile=opds-catalog;kind=navigation"/>
  <link rel="search" href="${xmlEscape(`${baseUrl}/opds/v1/opensearch.xml`)}" type="application/opensearchdescription+xml"/>

  <entry>
    <id>urn:bookheaven:nav:books</id>
    <title>All Books (${snapshot.books.length})</title>
    <updated>${now}</updated>
    <content type="text">Browse the complete e-book catalog sorted alphabetically.</content>
    <link rel="subsection" href="${xmlEscape(`${baseUrl}/opds/v1/books`)}" type="application/atom+xml;profile=opds-catalog;kind=acquisition"/>
  </entry>

  <entry>
    <id>urn:bookheaven:nav:recent</id>
    <title>Recently Added</title>
    <updated>${now}</updated>
    <content type="text">Latest books added to the Books library.</content>
    <link rel="subsection" href="${xmlEscape(`${baseUrl}/opds/v1/recent`)}" type="application/atom+xml;profile=opds-catalog;kind=acquisition"/>
  </entry>

  <entry>
    <id>urn:bookheaven:nav:authors</id>
    <title>Authors</title>
    <updated>${now}</updated>
    <content type="text">Browse books grouped by author.</content>
    <link rel="subsection" href="${xmlEscape(`${baseUrl}/opds/v1/authors`)}" type="application/atom+xml;profile=opds-catalog;kind=navigation"/>
  </entry>

  <entry>
    <id>urn:bookheaven:nav:series</id>
    <title>Series</title>
    <updated>${now}</updated>
    <content type="text">Browse numbered book series.</content>
    <link rel="subsection" href="${xmlEscape(`${baseUrl}/opds/v1/series`)}" type="application/atom+xml;profile=opds-catalog;kind=navigation"/>
  </entry>

  <entry>
    <id>urn:bookheaven:nav:collections</id>
    <title>Collections (${snapshot.collections.length})</title>
    <updated>${now}</updated>
    <content type="text">Curated library shelves and collections.</content>
    <link rel="subsection" href="${xmlEscape(`${baseUrl}/opds/v1/collections`)}" type="application/atom+xml;profile=opds-catalog;kind=navigation"/>
  </entry>
</feed>`;
}

export function renderOpdsAcquisitionFeed(
  title: string,
  selfPath: string,
  books: Book[],
  baseUrl: string
): string {
  const now = new Date().toISOString();
  const entries = books.map((b) => buildBookEntry(b, baseUrl)).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:opds="http://opds-spec.org/2010/catalog">
  <id>urn:bookheaven:feed:${xmlEscape(selfPath)}</id>
  <title>${xmlEscape(title)}</title>
  <updated>${now}</updated>
  <link rel="self" href="${xmlEscape(`${baseUrl}${selfPath}`)}" type="application/atom+xml;profile=opds-catalog;kind=acquisition"/>
  <link rel="start" href="${xmlEscape(`${baseUrl}/opds/v1`)}" type="application/atom+xml;profile=opds-catalog;kind=navigation"/>
  <link rel="search" href="${xmlEscape(`${baseUrl}/opds/v1/opensearch.xml`)}" type="application/opensearchdescription+xml"/>
${entries}
</feed>`;
}

export function renderOpdsNavigationList(
  title: string,
  selfPath: string,
  items: { id: string; title: string; subtitle: string; href: string; kind: 'acquisition' | 'navigation' }[],
  baseUrl: string
): string {
  const now = new Date().toISOString();
  const entries = items
    .map(
      (item) => `  <entry>
    <id>urn:bookheaven:item:${xmlEscape(item.id)}</id>
    <title>${xmlEscape(item.title)}</title>
    <updated>${now}</updated>
    <content type="text">${xmlEscape(item.subtitle)}</content>
    <link rel="subsection" href="${xmlEscape(`${baseUrl}${item.href}`)}" type="application/atom+xml;profile=opds-catalog;kind=${item.kind}"/>
  </entry>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>urn:bookheaven:nav:${xmlEscape(selfPath)}</id>
  <title>${xmlEscape(title)}</title>
  <updated>${now}</updated>
  <link rel="self" href="${xmlEscape(`${baseUrl}${selfPath}`)}" type="application/atom+xml;profile=opds-catalog;kind=navigation"/>
  <link rel="start" href="${xmlEscape(`${baseUrl}/opds/v1`)}" type="application/atom+xml;profile=opds-catalog;kind=navigation"/>
${entries}
</feed>`;
}

export function renderOpenSearchXml(libraryTitle: string, baseUrl: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">
  <ShortName>${xmlEscape(libraryTitle)}</ShortName>
  <Description>Search books in ${xmlEscape(libraryTitle)}</Description>
  <Url type="application/atom+xml;profile=opds-catalog;kind=acquisition" template="${xmlEscape(`${baseUrl}/opds/v1/search?q={searchTerms}`)}"/>
</OpenSearchDescription>`;
}
