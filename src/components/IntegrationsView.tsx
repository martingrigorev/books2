import { Check, Copy, Radio, RefreshCw, Rss, Smartphone } from 'lucide-react';
import { useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { Book, Profile, ServerConfig, SyncEvent } from '../types.ts';
import { formatShortDate } from '../utils/format.ts';

interface IntegrationsViewProps {
  books: Book[];
  activeProfile: Profile;
  serverConfig: ServerConfig;
  syncEvents: SyncEvent[];
  onRefreshSnapshot: () => Promise<void>;
  lang: LanguageCode;
}

export function IntegrationsView({
  books,
  activeProfile,
  serverConfig,
  syncEvents,
  onRefreshSnapshot,
  lang,
}: IntegrationsViewProps) {
  const t = translations[lang];
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const opdsUrl = `${origin}/opds/v1`;

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [xmlPreview, setXmlPreview] = useState<string>('');
  const [selectedFeed, setSelectedFeed] = useState<'root' | 'books' | 'authors'>('root');
  const [loadingXml, setLoadingXml] = useState(false);
  const [syncResult, setSyncResult] = useState<string>('');
  const [testingSync, setTestingSync] = useState(false);

  const copyText = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const inspectOpdsFeed = async (feed: 'root' | 'books' | 'authors') => {
    setSelectedFeed(feed);
    setLoadingXml(true);
    const path = feed === 'root' ? '/opds/v1' : feed === 'books' ? '/opds/v1/books' : '/opds/v1/authors';
    try {
      const res = await fetch(path);
      const xml = await res.text();
      setXmlPreview(xml);
    } finally {
      setLoadingXml(false);
    }
  };

  const handleSimulateKoreaderSync = async () => {
    const sampleBook = books[0];
    if (!sampleBook) return;
    setTestingSync(true);
    try {
      const res = await fetch('/syncs/progress', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-user': activeProfile.koreaderUsername,
        },
        body: JSON.stringify({
          document: sampleBook.documentHash,
          progress: '/body/DocFragment[2]/body/p[4].0',
          percentage: 0.45,
          device: 'Web Diagnostics',
        }),
      });
      const data = (await res.json()) as { document?: string; timestamp?: number };
      setSyncResult(`Synced "${sampleBook.title}" (${data.document?.slice(0, 8)}…)`);
      await onRefreshSnapshot();
    } finally {
      setTestingSync(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-8 max-w-5xl">
      <div>
        <h2 className="font-display text-xl font-semibold text-neutral-900 dark:text-neutral-100">
          {t.integrations.title}
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          {t.integrations.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              <Rss className="h-4 w-4 text-neutral-700 dark:text-neutral-300" />
              {t.integrations.opdsTitle}
            </div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400">
              {t.integrations.opdsEndpoint}
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800">
              <code className="text-xs font-mono text-neutral-800 dark:text-neutral-200 truncate flex-1">
                {opdsUrl}
              </code>
              <button
                type="button"
                onClick={() => copyText('opds', opdsUrl)}
                className="text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:underline inline-flex items-center gap-1 shrink-0"
              >
                {copiedKey === 'opds' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'opds' ? t.integrations.copied : t.integrations.copy}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => inspectOpdsFeed('root')}
            className="h-9 rounded-lg border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-[#262626] text-xs font-medium text-neutral-800 dark:text-neutral-200"
          >
            {t.integrations.inspectFeed}
          </button>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              <RefreshCw className="h-4 w-4 text-neutral-700 dark:text-neutral-300" />
              {t.integrations.koreaderTitle}
            </div>
            <div className="flex items-center gap-2 p-2 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-800">
              <code className="text-xs font-mono text-neutral-800 dark:text-neutral-200 truncate flex-1">
                {origin}
              </code>
              <button
                type="button"
                onClick={() => copyText('koreader', origin)}
                className="text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:underline inline-flex items-center gap-1 shrink-0"
              >
                {copiedKey === 'koreader' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'koreader' ? t.integrations.copied : t.integrations.copy}
              </button>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              {t.integrations.koreaderHint} (<span className="font-mono text-neutral-700 dark:text-neutral-300">@{activeProfile.koreaderUsername}</span>)
            </p>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              disabled={testingSync || books.length === 0}
              onClick={handleSimulateKoreaderSync}
              className="w-full h-9 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-medium disabled:opacity-50"
            >
              {t.integrations.simulateSync}
            </button>
            {syncResult && (
              <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 truncate">
                {syncResult}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              <Smartphone className="h-4 w-4 text-neutral-700 dark:text-neutral-300" />
              {t.integrations.autoDiscoveryTitle}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              {t.integrations.autoDiscoveryDesc}
            </p>
          </div>

          <div className="space-y-1.5 text-xs font-mono tabular-nums pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <div className="flex justify-between">
              <span className="text-neutral-500">UDP Broadcast</span>
              <span className="text-neutral-800 dark:text-neutral-200">:{serverConfig.autoDiscoveryPort}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Discovery API</span>
              <a
                href="/api/v1/discovery"
                target="_blank"
                rel="noreferrer"
                className="text-neutral-800 dark:text-neutral-200 hover:underline"
              >
                /api/v1/discovery
              </a>
            </div>
          </div>
        </div>
      </div>

      {xmlPreview && (
        <section className="rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-neutral-700 dark:text-neutral-300" />
              <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                OPDS v1.2 Atom XML
              </span>
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-neutral-100 dark:bg-[#141414] rounded-lg">
              {(['root', 'books', 'authors'] as const).map((feed) => (
                <button
                  key={feed}
                  type="button"
                  onClick={() => inspectOpdsFeed(feed)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors ${
                    selectedFeed === feed
                      ? 'bg-white dark:bg-[#2A2A2A] text-neutral-900 dark:text-neutral-100 shadow-xs'
                      : 'text-neutral-500 hover:text-neutral-800 dark:text-neutral-400'
                  }`}
                >
                  /opds/v1{feed === 'root' ? '' : `/${feed}`}
                </button>
              ))}
            </div>
          </div>
          <pre className="p-4 text-xs font-mono text-neutral-700 dark:text-neutral-300 overflow-x-auto max-h-80 leading-relaxed">
            {loadingXml ? 'Loading XML…' : xmlPreview}
          </pre>
        </section>
      )}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          {t.integrations.syncHistory}
        </h3>
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1E1E1E]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
                <th className="py-2.5 px-4">Source</th>
                <th className="py-2.5 px-3">Profile</th>
                <th className="py-2.5 px-3">Book</th>
                <th className="py-2.5 px-3">Event</th>
                <th className="py-2.5 px-4 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {syncEvents.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-2.5 px-4 font-mono text-neutral-700 dark:text-neutral-300">
                    {ev.source}
                  </td>
                  <td className="py-2.5 px-3 text-neutral-700 dark:text-neutral-300">{ev.profileName}</td>
                  <td className="py-2.5 px-3 font-medium text-neutral-900 dark:text-neutral-100">
                    {ev.bookTitle || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-neutral-600 dark:text-neutral-400">
                    {ev.action}
                    {ev.percentage !== undefined ? ` · ${ev.percentage}%` : ''}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-neutral-500">
                    {formatShortDate(ev.timestamp)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
