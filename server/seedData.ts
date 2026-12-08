import type { LibrarySnapshot } from '../src/types.ts';

export function createInitialSnapshot(): LibrarySnapshot {
  const now = new Date().toISOString();

  return {
    serverConfig: {
      libraryTitle: 'Books',
      autoDiscoveryPort: 27007,
      autoDiscoveryEnabled: true,
      opdsEnabled: true,
      koreaderSyncEnabled: true,
      opdsPageSize: 25,
    },
    profiles: [
      {
        id: 'profile-alex',
        name: 'Alex',
        avatarColor: '#2563EB',
        koreaderUsername: 'alex',
        koreaderPasswordHash: 'bookheaven',
        createdAt: '2026-01-14T09:15:00.000Z',
        dailyGoalMinutes: 30,
      },
      {
        id: 'profile-elena',
        name: 'Elena',
        avatarColor: '#0F766E',
        koreaderUsername: 'elena',
        koreaderPasswordHash: 'bookheaven',
        createdAt: '2026-02-02T14:20:00.000Z',
        dailyGoalMinutes: 45,
      },
    ],
    collections: [
      {
        id: 'col-gothic',
        name: 'Gothic & Nocturnal',
        description: 'Atmospheric 19th-century tales of ambition, mystery, and shadowed landscapes.',
        createdAt: '2026-01-15T10:00:00.000Z',
      },
      {
        id: 'col-voyages',
        name: 'Maritime & Epics',
        description: 'Great journeys across uncharted waters, from the Aegean to the open Pacific.',
        createdAt: '2026-01-20T12:00:00.000Z',
      },
      {
        id: 'col-philosophy',
        name: 'Stoic & Statecraft',
        description: 'Foundational notebooks on discipline, leadership, and civic reflection.',
        createdAt: '2026-02-05T16:30:00.000Z',
      },
    ],
    fonts: [
      {
        id: 'font-georgia',
        name: 'Georgia Classic',
        family: 'Georgia, "Times New Roman", serif',
        format: 'builtin',
        fileSizeBytes: 142800,
        isBuiltin: true,
        addedAt: '2026-01-10T08:00:00.000Z',
      },
      {
        id: 'font-charter',
        name: 'Charter Book',
        family: '"Charter", "Bitstream Charter", Georgia, serif',
        format: 'builtin',
        fileSizeBytes: 189400,
        isBuiltin: true,
        addedAt: '2026-01-10T08:05:00.000Z',
      },
      {
        id: 'font-palatino',
        name: 'Palatino Antiqua',
        family: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif',
        format: 'builtin',
        fileSizeBytes: 164200,
        isBuiltin: true,
        addedAt: '2026-01-10T08:10:00.000Z',
      },
      {
        id: 'font-system-sans',
        name: 'System Sans',
        family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        format: 'builtin',
        fileSizeBytes: 128000,
        isBuiltin: true,
        addedAt: '2026-01-10T08:15:00.000Z',
      },
      {
        id: 'font-mono',
        name: 'System Mono',
        family: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        format: 'builtin',
        fileSizeBytes: 118500,
        isBuiltin: true,
        addedAt: '2026-01-10T08:20:00.000Z',
      },
    ],
    books: [
      {
        id: 'book-frankenstein',
        title: 'Frankenstein',
        subtitle: 'Or, The Modern Prometheus',
        author: 'Mary Shelley',
        description:
          'An Arctic expedition rescues a frostbitten natural philosopher whose obsession with animating lifeless matter unleashed a tragedy across Europe and the polar ice.',
        coverUrl: '/src/assets/images/cover_frankenstein_1796715046865.jpg',
        coverAccent: '#334155',
        format: 'EPUB',
        fileSizeBytes: 648200,
        language: 'en',
        publisher: 'Lackington, Hughes, Harding, Mavor & Jones',
        publishedYear: '1818',
        isbn: '9780141439471',
        series: 'Romantic Gothic',
        seriesIndex: 1,
        tags: ['Gothic', 'Science Fiction', 'Classics'],
        collectionIds: ['col-gothic'],
        wordCount: 74900,
        pageCount: 280,
        addedAt: '2026-01-18T10:15:00.000Z',
        updatedAt: now,
        documentHash: '8a3c91f4d20e61b7a98c53e1092a4f11',
        chapters: [
          {
            id: 'ch-1',
            title: 'Letter I — St. Petersburg & the Northern Sea',
            content: `You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings. I arrived here yesterday, and my first task is to assure my dear sister of my welfare and increasing confidence in the success of my undertaking.

I am already far north of London, and as I walk in the streets of Petersburgh, I feel a cold northern breeze play upon my cheeks, which braces my nerves and fills me with delight. Do you understand this feeling? This breeze, which has travelled from the regions towards which I am advancing, gives me a foretaste of those icy climes.

Inspired by this wind of promise, my daydreams become more fervent and vivid. I try in vain to be persuaded that the pole is the seat of frost and desolation; it ever presents itself to my imagination as the region of beauty and delight.`,
          },
          {
            id: 'ch-2',
            title: 'Chapter I — Geneva & Early Studies',
            content: `I am by birth a Genevese, and my family is one of the most distinguished of that republic. My ancestors had been for many years counsellors and syndics, and my father had filled several public situations with honour and reputation.

As a child, the natural world presented itself as a secret which I desired to divine. Curiosity, earnest research to learn the hidden laws of nature, gladness akin to rapture as they were unfolded to me, are among the earliest sensations I can remember.

Under the tall pines beside Lake Geneva and amid the sudden alpine storms of summer, every flash of lightning seemed to sketch an outline of forces waiting to be understood.`,
          },
          {
            id: 'ch-3',
            title: 'Chapter IV — The Laboratory at Ingolstadt',
            content: `From this day natural philosophy, and particularly chemistry, in the most comprehensive sense of the term, became nearly my sole occupation. I read with ardour those works, so full of genius and discrimination, which modern inquirers have written on these subjects.

Two years passed in this manner, during which I paid no visit to Geneva, but was engaged, heart and soul, in the pursuit of some discoveries which I hoped to make. None but those who have experienced them can conceive of the enticements of science.

In a solitary chamber, or rather cell, at the top of the house, and separated from all the other apartments by a gallery and staircase, I kept my workshop of prolonged nightly observation.`,
          },
        ],
      },
      {
        id: 'book-gatsby',
        title: 'The Great Gatsby',
        subtitle: 'Jazz Age Editions',
        author: 'F. Scott Fitzgerald',
        description:
          'Nick Carraway moves to West Egg in the summer of 1922 and becomes drawn into the glittering world of his enigmatic neighbor Jay Gatsby and the green light across the bay.',
        coverUrl: '/src/assets/images/cover_gatsby_1796715046938.jpg',
        coverAccent: '#1E3A5F',
        format: 'EPUB',
        fileSizeBytes: 512400,
        language: 'en',
        publisher: 'Charles Scribner’s Sons',
        publishedYear: '1925',
        isbn: '9780743273565',
        series: 'American Modernism',
        seriesIndex: 1,
        tags: ['Modernism', 'Literary Fiction', 'Jazz Age'],
        collectionIds: [],
        wordCount: 47094,
        pageCount: 180,
        addedAt: '2026-01-22T14:40:00.000Z',
        updatedAt: now,
        documentHash: '2c7b19e84a3109f56d22b81c4e93a702',
        chapters: [
          {
            id: 'ch-1',
            title: 'Chapter I — West Egg & East Egg',
            content: `In my younger and more vulnerable years my father gave me some advice that I have been turning over in my mind ever since. Whenever you feel like criticizing anyone, he told me, just remember that all the people in this world have not had the advantages that you have had.

My house was at the very tip of the egg, only fifty yards from the Sound, and squeezed between two huge places that rented for twelve or fifteen thousand a season. The one on my right was a colossal affair by any standard, with a marble swimming pool and more than forty acres of lawn and garden.

Across the courtesy bay the white palaces of fashionable East Egg glittered along the water, and the air held the faint hum of summer motorboats.`,
          },
          {
            id: 'ch-2',
            title: 'Chapter III — Lanterns on the Lawn',
            content: `There was music from my neighbour’s house through the summer nights. In his blue gardens men and girls came and went like moths among the whisperings and the champagne and the stars.

At high tide in the afternoon I watched his guests diving from the tower of his raft, or taking the sun on the hot sand of his beach while his two motorboats slit the waters of the Sound.

By seven o’clock the orchestra has arrived, no thin five-piece affair, but a whole pitful of oboes and trombones and saxophones and viols and cornets and piccolos.`,
          },
        ],
      },
      {
        id: 'book-odyssey',
        title: 'The Odyssey',
        subtitle: 'Annotated Folio Edition',
        author: 'Homer',
        description:
          'Following the fall of Troy, Odysseus endures ten years of storms, sirens, and divine trials across the Mediterranean to return to Ithaca and his household.',
        coverUrl: '/src/assets/images/cover_odyssey_1796715047194.jpg',
        coverAccent: '#9A3412',
        format: 'EPUB',
        fileSizeBytes: 1240900,
        language: 'en',
        publisher: 'Oxford Classical Press',
        publishedYear: '1900',
        isbn: '9780140268867',
        series: 'Homeric Epics',
        seriesIndex: 2,
        tags: ['Mythology', 'Poetry', 'Classics'],
        collectionIds: ['col-voyages'],
        wordCount: 121500,
        pageCount: 541,
        addedAt: '2026-01-25T11:00:00.000Z',
        updatedAt: now,
        documentHash: '91d4f3c870b24a6e1185c3d90a7b2403',
        chapters: [
          {
            id: 'ch-1',
            title: 'Book I — Council of the Gods',
            content: `Tell me, Muse, of the man of many ways, who was driven far journeys, after he had sacked Troy’s sacred citadel. Many were they whose cities he saw, whose minds he learned of, many the pains he suffered in his spirit on the wide sea, struggling for his own life and the homecoming of his companions.

Even so he could not save his companions, hard though he strove to; they were destroyed by their own wild recklessness, fools, who devoured the oxen of Helios, the Sun God, and he took away the day of their homecoming.

Now all the rest, as many as fled from sheer destruction, were at home, safe from both war and sea; only Odysseus, longing for his wife and homecoming, was held back in hollow caves.`,
          },
          {
            id: 'ch-2',
            title: 'Book V — Raft Across the Wine-Dark Sea',
            content: `Dawn rose from her bed beside lordly Tithonus, bringing light to immortals and to mortal men. Under the cedar canopy of Ogygia, Odysseus trimmed timber with a double-edged bronze axe and bound crossbeams against the rising swell.

For seventeen days he sailed steadily across the open deep, keeping the Great Bear on his left hand as he watched the Pleiades and late-setting Bootes above the dark horizon.`,
          },
        ],
      },
      {
        id: 'book-mobydick',
        title: 'Moby-Dick',
        subtitle: 'Or, The Whale',
        author: 'Herman Melville',
        description:
          'Ishmael signs aboard the whaling ship Pequod out of Nantucket and witnesses Captain Ahab’s relentless pursuit of an elusive white sperm whale.',
        coverUrl: '/src/assets/images/cover_mobydick_1796715047349.jpg',
        coverAccent: '#1E40AF',
        format: 'EPUB',
        fileSizeBytes: 1584300,
        language: 'en',
        publisher: 'Harper & Brothers',
        publishedYear: '1851',
        isbn: '9780142437247',
        series: 'American Modernism',
        seriesIndex: 2,
        tags: ['Maritime', 'Adventure', 'Classics'],
        collectionIds: ['col-voyages'],
        wordCount: 209117,
        pageCount: 635,
        addedAt: '2026-02-01T19:20:00.000Z',
        updatedAt: now,
        documentHash: '4f81a2c9d7e350b1648a09c27e11f504',
        chapters: [
          {
            id: 'ch-1',
            title: 'Chapter 1 — Loomings',
            content: `Call me Ishmael. Some years ago—never mind how long precisely—having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world.

It is a way I have of driving off the spleen and regulating the circulation. Whenever I find myself growing grim about the mouth; whenever it is a damp, drizzly November in my soul; then, I account it high time to get to sea as soon as I can.

Look at the crowds of water-gazers in Manhattan: posted like silent sentinels all around the town, thousands of mortal men fixed in ocean reveries.`,
          },
          {
            id: 'ch-2',
            title: 'Chapter 28 — Ahab on the Quarterdeck',
            content: `For several days after leaving Nantucket, nothing above hatches was seen of Captain Ahab. The mates regularly relieved each other at the helm while the Pequod drove southward through slate-grey Atlantic swells.

One morning, as the sun cleared the eastern mist, he stood by the mizzen shrouds, his figure etched sharply against the salted timber and canvas rigging.`,
          },
        ],
      },
      {
        id: 'book-dracula',
        title: 'Dracula',
        subtitle: 'Archival Epistolary Edition',
        author: 'Bram Stoker',
        description:
          'Compiled from journals, letters, and ship logs, solicitor Jonathan Harker’s journey to Transylvania uncovers an ancient count preparing passage to Victorian London.',
        coverUrl: '/src/assets/images/cover_dracula_1796715046636.jpg',
        coverAccent: '#7F1D1D',
        format: 'EPUB',
        fileSizeBytes: 984100,
        language: 'en',
        publisher: 'Archibald Constable and Company',
        publishedYear: '1897',
        isbn: '9780141439846',
        series: 'Romantic Gothic',
        seriesIndex: 2,
        tags: ['Gothic', 'Epistolary', 'Horror'],
        collectionIds: ['col-gothic'],
        wordCount: 160098,
        pageCount: 418,
        addedAt: '2026-02-04T21:10:00.000Z',
        updatedAt: now,
        documentHash: '7b53c1a9f0e284d6193b72e45a80c605',
        chapters: [
          {
            id: 'ch-1',
            title: 'Chapter I — Jonathan Harker’s Journal',
            content: `3 May. Bistritz.—Left Munich at 8:35 P. M., on 1st May, arriving at Vienna early next morning; should have arrived at 6:46, but train was an hour late. Buda-Pesth seems a wonderful place, from the glimpse which I got of it from the train and the little I could walk through the streets.

The impression I had was that we were leaving the West and entering the East; the most western of splendid bridges over the Danube, which is here of noble width and depth, took us among the traditions of Turkish rule.

Beyond Klausenburgh, the coach wound up the Borgo Pass under towering pines as dusk settled into the Carpathian valleys.`,
          },
          {
            id: 'ch-2',
            title: 'Chapter VII — Cutting from The Dailygraph',
            content: `8 August.—One of the greatest and suddenest storms on record has just been experienced here, with results both strange and unique. The weather had been somewhat sultry, but not to any degree uncommon in the month of August.

At Whitby harbour, watchers along the East Cliff saw a foreign schooner with tattered sails steer silently through the foaming surf into the shelter of the pier.`,
          },
        ],
      },
      {
        id: 'book-meditations',
        title: 'Meditations',
        subtitle: 'Private Notebooks of Marcus Aurelius',
        author: 'Marcus Aurelius',
        description:
          'Twelve books of personal reflections composed on campaign along the Danube frontier, exploring stoic equanimity, duty, and the fleeting measure of time.',
        coverUrl: '/src/assets/images/cover_meditations_1796715047278.jpg',
        coverAccent: '#57534E',
        format: 'PDF',
        fileSizeBytes: 842000,
        language: 'en',
        publisher: 'Modern Library Classical',
        publishedYear: '180',
        isbn: '9780812968255',
        tags: ['Philosophy', 'Stoicism', 'History'],
        collectionIds: ['col-philosophy'],
        wordCount: 53400,
        pageCount: 254,
        addedAt: '2026-02-08T08:45:00.000Z',
        updatedAt: now,
        documentHash: '3d94e6b1c8027a5f4120d8e39b64a706',
        chapters: [
          {
            id: 'ch-1',
            title: 'Book II — Written Among the Quadi at Granua',
            content: `Begin the morning by saying to thyself: I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.

Every moment think steadily as a Roman and a man to do what thou hast in hand with perfect and simple dignity, and feeling of affection, and freedom, and justice; and to give thyself relief from all other thoughts.

Remember how long thou hast been putting off these things, and how often thou hast received an opportunity from the gods, and yet dost not use it.`,
          },
          {
            id: 'ch-2',
            title: 'Book IV — The Inner Citadel',
            content: `Men seek retreats for themselves, houses in the country, sea-shores, and mountains; and thou too art wont to desire such things very much. But this is altogether a mark of the most common sort of men, for it is in thy power whenever thou shalt choose to retire into thyself.

For nowhere either with more quiet or more freedom from trouble does a man retire than into his own soul, particularly when he has within him such thoughts that by looking into them he is immediately in perfect tranquillity.`,
          },
        ],
      },
      {
        id: 'book-pride',
        title: 'Pride and Prejudice',
        subtitle: 'Clothbound Regency Edition',
        author: 'Jane Austen',
        description:
          'Elizabeth Bennet navigates family expectations, sharp wit, and social misunderstanding across Hertfordshire estates and Pemberley.',
        coverUrl: '',
        coverAccent: '#0F766E',
        format: 'EPUB',
        fileSizeBytes: 724600,
        language: 'en',
        publisher: 'T. Egerton, Whitehall',
        publishedYear: '1813',
        isbn: '9780141439518',
        tags: ['Classics', 'Social Satire', 'Literature'],
        collectionIds: [],
        wordCount: 122189,
        pageCount: 432,
        addedAt: '2026-02-11T13:20:00.000Z',
        updatedAt: now,
        documentHash: '5e29b7d3a1c840f6291e50a83d72b807',
        chapters: [
          {
            id: 'ch-1',
            title: 'Chapter I — Netherfield Park',
            content: `It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters.

"My dear Mr. Bennet," said his lady to him one day, "have you heard that Netherfield Park is let at last?" Mr. Bennet replied that he had not.`,
          },
        ],
      },
      {
        id: 'book-prince',
        title: 'The Prince',
        subtitle: 'Florentine Archive Text',
        author: 'Niccolò Machiavelli',
        description:
          'A concise Renaissance treatise examining civic stability, political pragmatism, and the mechanics of governance in shifting city-states.',
        coverUrl: '',
        coverAccent: '#3730A3',
        format: 'EPUB',
        fileSizeBytes: 396000,
        language: 'en',
        publisher: 'Antonio Blado d’Asola',
        publishedYear: '1532',
        isbn: '9780140449150',
        tags: ['Philosophy', 'Politics', 'Renaissance'],
        collectionIds: ['col-philosophy'],
        wordCount: 31800,
        pageCount: 144,
        addedAt: '2026-02-14T17:05:00.000Z',
        updatedAt: now,
        documentHash: '1a64f8e2c9305b7d284a16f90c35d908',
        chapters: [
          {
            id: 'ch-1',
            title: 'Chapter I — How Many Kinds of Principalities There Are',
            content: `All states, all powers, that have held and hold rule over men have been and are either republics or principalities. Principalities are either hereditary, in which the family has been long established; or they are new.

The new are either entirely new, as was Milan to Francesco Sforza, or they are, as it were, members annexed to the hereditary state of the prince who has acquired them.`,
          },
        ],
      },
    ],
    progress: [
      {
        bookId: 'book-frankenstein',
        profileId: 'profile-alex',
        percentage: 64,
        status: 'reading',
        currentChapterIndex: 2,
        elapsedSeconds: 5820,
        startedAt: '2026-02-01T20:00:00.000Z',
        lastReadAt: '2026-02-15T22:10:00.000Z',
        koreaderProgress: '/body/DocFragment[3]/body/p[2].0',
        bookmarks: [
          {
            id: 'bm-1',
            chapterIndex: 1,
            chapterTitle: 'Chapter I — Geneva & Early Studies',
            percentage: 35,
            note: 'Lake Geneva storm observation',
            createdAt: '2026-02-06T21:14:00.000Z',
          },
        ],
      },
      {
        bookId: 'book-odyssey',
        profileId: 'profile-alex',
        percentage: 28,
        status: 'reading',
        currentChapterIndex: 1,
        elapsedSeconds: 3120,
        startedAt: '2026-02-10T18:30:00.000Z',
        lastReadAt: '2026-02-14T21:40:00.000Z',
        koreaderProgress: '/body/DocFragment[2]/body/p[1].0',
        bookmarks: [],
      },
      {
        bookId: 'book-gatsby',
        profileId: 'profile-alex',
        percentage: 100,
        status: 'finished',
        currentChapterIndex: 1,
        elapsedSeconds: 9420,
        startedAt: '2026-01-23T19:00:00.000Z',
        lastReadAt: '2026-01-30T23:05:00.000Z',
        finishedAt: '2026-01-30T23:05:00.000Z',
        bookmarks: [],
      },
      {
        bookId: 'book-meditations',
        profileId: 'profile-elena',
        percentage: 52,
        status: 'reading',
        currentChapterIndex: 1,
        elapsedSeconds: 4200,
        startedAt: '2026-02-09T07:30:00.000Z',
        lastReadAt: '2026-02-15T08:15:00.000Z',
        bookmarks: [],
      },
      {
        bookId: 'book-dracula',
        profileId: 'profile-elena',
        percentage: 100,
        status: 'finished',
        currentChapterIndex: 1,
        elapsedSeconds: 12600,
        startedAt: '2026-02-04T21:30:00.000Z',
        lastReadAt: '2026-02-12T22:45:00.000Z',
        finishedAt: '2026-02-12T22:45:00.000Z',
        bookmarks: [],
      },
    ],
    syncEvents: [
      {
        id: 'sync-1',
        source: 'koreader',
        profileName: 'Alex',
        bookTitle: 'Frankenstein',
        documentHash: '8a3c91f4d20e61b7a98c53e1092a4f11',
        percentage: 64,
        action: 'PUT /syncs/progress — Position synced from Boox Palma',
        timestamp: '2026-02-15T22:10:00.000Z',
      },
      {
        id: 'sync-2',
        source: 'opds',
        profileName: 'Elena',
        bookTitle: 'Meditations',
        action: 'GET /opds/v1/books — Catalog acquired via OPDS v1.2',
        timestamp: '2026-02-15T08:12:00.000Z',
      },
      {
        id: 'sync-3',
        source: 'reader-app',
        profileName: 'Alex',
        bookTitle: 'The Odyssey',
        documentHash: '91d4f3c870b24a6e1185c3d90a7b2403',
        percentage: 28,
        action: 'Auto-discovery UDP :27007 handshake & progress sync',
        timestamp: '2026-02-14T21:40:00.000Z',
      },
    ],
  };
}
