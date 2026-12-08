import { KeyRound, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { PublicUser, UserRole } from '../types.ts';
import { formatShortDate } from '../utils/format.ts';

interface UsersViewProps {
  authToken: string | null;
  currentUser: PublicUser;
  onUserCreated?: () => Promise<void>;
  lang: LanguageCode;
}

export function UsersView({ authToken, currentUser, onUserCreated, lang }: UsersViewProps) {
  const t = translations[lang];
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [password, setPassword] = useState('');
  const [requireChange, setRequireChange] = useState(true);
  const [creating, setCreating] = useState(false);

  const buildHeaders = useCallback(
    (json = false): Record<string, string> => {
      const h: Record<string, string> = { 'X-Requested-With': 'BooksApp' };
      if (json) h['Content-Type'] = 'application/json';
      if (authToken) h.Authorization = `Bearer ${authToken}`;
      return h;
    },
    [authToken]
  );

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/users', {
        credentials: 'include',
        headers: buildHeaders(false),
      });
      if (!res.ok) throw new Error('Failed to load users');
      const data = (await res.json()) as { users: PublicUser[] };
      setUsers(data.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch users');
    } finally {
      setLoading(false);
    }
  }, [buildHeaders]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({
          username: username.trim(),
          displayName: displayName.trim() || username.trim(),
          role,
          password,
          mustChangePassword: requireChange,
        }),
      });
      const data = (await res.json()) as { user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || 'Could not create user');
        return;
      }
      setUsers((prev) => [...prev, data.user!]);
      setUsername('');
      setDisplayName('');
      setPassword('');
      if (onUserCreated) await onUserCreated();
    } finally {
      setCreating(false);
    }
  };

  const handleForceReset = async (user: PublicUser) => {
    const res = await fetch(`/api/users/${user.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ mustChangePassword: !user.mustChangePassword }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { user: PublicUser };
    setUsers((prev) => prev.map((u) => (u.id === user.id ? data.user : u)));
  };

  const handleDelete = async (userId: string) => {
    const res = await fetch(`/api/users/${userId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setError(err.error || 'Delete failed');
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-xl font-semibold text-neutral-900 dark:text-neutral-100">
          {t.users.title}
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{t.users.subtitle}</p>
      </div>

      {/* Add User Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
              {t.users.username}
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="reader1"
              className="w-full h-9 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm font-mono text-neutral-900 dark:text-neutral-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
              {t.users.displayName}
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Reader Name"
              className="w-full h-9 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
              {t.users.tempPassword}
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.auth.minChars}
              className="w-full h-9 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
              {t.users.role}
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full h-9 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
            >
              <option value="user">{t.auth.userBadge}</option>
              <option value="admin">{t.auth.adminBadge}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={requireChange}
              onChange={(e) => setRequireChange(e.target.checked)}
              className="rounded accent-neutral-900 dark:accent-neutral-200"
            />
            {t.users.requireChange}
          </label>

          <button
            type="submit"
            disabled={creating}
            className="h-9 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {t.users.createUser}
          </button>
        </div>

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </form>

      {/* Users List */}
      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1E1E1E]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
              <th className="py-2.5 px-4">{t.users.username}</th>
              <th className="py-2.5 px-3">{t.users.displayName}</th>
              <th className="py-2.5 px-3">{t.users.role}</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 hidden sm:table-cell">Created</th>
              <th className="py-2.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-neutral-400">
                  Loading…
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id}>
                  <td className="py-3 px-4 font-mono font-medium text-neutral-900 dark:text-neutral-100">
                    {user.username}
                  </td>
                  <td className="py-3 px-3 text-neutral-700 dark:text-neutral-300">
                    {user.displayName}
                  </td>
                  <td className="py-3 px-3 text-neutral-600 dark:text-neutral-400">
                    {user.role === 'admin' ? t.auth.adminBadge : t.auth.userBadge}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={
                        user.mustChangePassword
                          ? 'text-amber-600 dark:text-amber-400 font-medium'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }
                    >
                      {user.mustChangePassword ? t.users.mustChangeLabel : t.users.activeLabel}
                    </span>
                  </td>
                  <td className="py-3 px-3 hidden sm:table-cell font-mono tabular-nums text-neutral-500">
                    {formatShortDate(user.createdAt)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleForceReset(user)}
                      title={t.users.forceReset}
                      className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300 hover:underline mr-3"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      {t.users.forceReset}
                    </button>
                    {user.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() => handleDelete(user.id)}
                        aria-label={`${t.users.delete} ${user.username}`}
                        className="p-1 text-neutral-400 hover:text-red-600 inline-flex items-center"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
