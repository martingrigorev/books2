import {
  Check,
  Copy,
  Eye,
  EyeOff,
  FolderLock,
  KeyRound,
  Library,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  User as UserIcon,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { Profile, PublicUser, UserRole } from '../types.ts';
import { formatShortDate } from '../utils/format.ts';

interface UsersViewProps {
  authToken: string | null;
  currentUser: PublicUser;
  profiles: Profile[];
  onUserCreated?: () => Promise<void>;
  lang: LanguageCode;
}

const AVATAR_COLORS = [
  '#2563EB', // Blue
  '#0F766E', // Teal
  '#7C3AED', // Purple
  '#D97706', // Amber
  '#E11D48', // Rose
  '#475569', // Slate
  '#6F482C', // Coffee
];

function generateFriendlyPassword(): string {
  const words = ['book', 'read', 'page', 'leaf', 'star', 'echo', 'dawn', 'moon', 'flow', 'wind'];
  const word = words[Math.floor(Math.random() * words.length)];
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let rand = '';
  for (let i = 0; i < 4; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${word}-${rand}`;
}

export function UsersView({ authToken, currentUser, profiles, onUserCreated, lang }: UsersViewProps) {
  const t = translations[lang];
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Modals state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<PublicUser | null>(null);
  const [credentialsModal, setCredentialsModal] = useState<{
    username: string;
    displayName: string;
    password: string;
    role: UserRole;
    shareAdminLibrary: boolean;
  } | null>(null);

  // Create form state
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [requireChange, setRequireChange] = useState(true);
  const [shareAdminLibrary, setShareAdminLibrary] = useState(true);
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [submitting, setSubmitting] = useState(false);

  // Edit form state
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('user');
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editRequireChange, setEditRequireChange] = useState(false);
  const [editShareLibrary, setEditShareLibrary] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  // Copy notice
  const [copiedNotice, setCopiedNotice] = useState(false);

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

  const openCreateModal = () => {
    const genPass = generateFriendlyPassword();
    setUsername('');
    setDisplayName('');
    setRole('user');
    setPassword(genPass);
    setShowPassword(true);
    setRequireChange(true);
    setShareAdminLibrary(true);
    setAvatarColor(AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)]);
    setError('');
    setCreateModalOpen(true);
  };

  const handleGeneratePassword = () => {
    setPassword(generateFriendlyPassword());
    setShowPassword(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
      const finalDisplayName = displayName.trim() || cleanUser;
      const effectiveShare = role === 'admin' ? true : shareAdminLibrary;
      const res = await fetch('/api/users', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({
          username: cleanUser,
          displayName: finalDisplayName,
          role,
          password,
          mustChangePassword: requireChange,
          shareAdminLibrary: effectiveShare,
          avatarColor,
        }),
      });
      const data = (await res.json()) as { user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || 'Could not create user');
        return;
      }
      setUsers((prev) => [...prev, data.user!]);
      setCreateModalOpen(false);
      setCredentialsModal({
        username: cleanUser,
        displayName: finalDisplayName,
        password,
        role,
        shareAdminLibrary: data.user.shareAdminLibrary,
      });
      if (onUserCreated) await onUserCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (target: PublicUser) => {
    setEditUser(target);
    setEditDisplayName(target.displayName);
    setEditRole(target.role);
    setEditPassword('');
    setShowEditPassword(false);
    setEditRequireChange(target.mustChangePassword);
    setEditShareLibrary(target.role === 'admin' ? true : target.shareAdminLibrary !== false);
    setError('');
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setSavingEdit(true);
    setError('');
    try {
      const effectiveShare = editRole === 'admin' ? true : editShareLibrary;
      const payload: {
        displayName: string;
        role: UserRole;
        mustChangePassword: boolean;
        shareAdminLibrary: boolean;
        password?: string;
      } = {
        displayName: editDisplayName.trim() || editUser.username,
        role: editRole,
        mustChangePassword: editRequireChange,
        shareAdminLibrary: effectiveShare,
      };
      if (editPassword.trim()) {
        payload.password = editPassword.trim();
      }
      const res = await fetch(`/api/users/${editUser.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || 'Update failed');
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === editUser.id ? data.user! : u)));
      setEditUser(null);
      if (onUserCreated) await onUserCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (userToDelete: PublicUser) => {
    if (!window.confirm(`${t.users.confirmDelete} (${userToDelete.username})`)) {
      return;
    }
    const res = await fetch(`/api/users/${userToDelete.id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setError(err.error || 'Delete failed');
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== userToDelete.id));
  };

  const handleCopyCredentials = (c: { username: string; password: string }) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const text = [
      `${t.brand} — ${origin}`,
      `${t.users.username}: ${c.username}`,
      `${t.users.tempPassword}: ${c.password}`,
    ].join('\n');
    navigator.clipboard.writeText(text).then(() => {
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2000);
    });
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, search]);

  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === 'admin').length;
    const readers = total - admins;
    return { total, admins, readers };
  }, [users]);

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 flex items-center gap-2">
            <Users className="h-5 w-5 text-neutral-700 coffee:text-[#6F482C] dark:text-neutral-300" />
            {t.users.title}
          </h2>
          <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 mt-1 leading-relaxed">
            {t.users.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="h-10 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition-colors shrink-0 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          {t.users.addUserBtn}
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-3.5 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-neutral-100 coffee:bg-[#EFE6D8] dark:bg-neutral-800 flex items-center justify-center text-neutral-700 coffee:text-[#5B402D] dark:text-neutral-200 shrink-0">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 uppercase tracking-wider font-medium">
              {t.users.totalUsers}
            </div>
            <div className="font-display text-lg font-semibold font-mono tabular-nums text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
              {stats.total}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-3.5 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-emerald-50 coffee:bg-[#E7E2CE] text-emerald-700 coffee:text-[#4D5A36] dark:bg-emerald-950/40 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <UserCheck className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 uppercase tracking-wider font-medium">
              {t.users.readersCount}
            </div>
            <div className="font-display text-lg font-semibold font-mono tabular-nums text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
              {stats.readers}
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-3.5 flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-amber-50 coffee:bg-[#F2DFCA] text-amber-700 coffee:text-[#8C4A1F] dark:bg-amber-950/40 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[11px] text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 uppercase tracking-wider font-medium">
              {t.users.adminsCount}
            </div>
            <div className="font-display text-lg font-semibold font-mono tabular-nums text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
              {stats.admins}
            </div>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 coffee:text-[#866953]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.users.searchUsers}
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 text-xs text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 placeholder:text-neutral-400 coffee:placeholder:text-[#866953]"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 bg-neutral-50/60 coffee:bg-[#EFE6D8] dark:bg-[#171717]">
                <th className="py-3 px-4 font-semibold">{t.users.displayName}</th>
                <th className="py-3 px-3 font-semibold">{t.users.username}</th>
                <th className="py-3 px-3 font-semibold">{t.users.role}</th>
                <th className="py-3 px-3 font-semibold">{t.users.libraryColumn}</th>
                <th className="py-3 px-3 font-semibold">{t.users.statusColumn}</th>
                <th className="py-3 px-3 hidden md:table-cell font-semibold">{t.users.createdColumn}</th>
                <th className="py-3 px-4 text-right font-semibold">{t.users.actionsColumn}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 coffee:divide-[#E8D8C6] dark:divide-neutral-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-neutral-400 coffee:text-[#866953]">
                    {t.users.loadingUsers}
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-neutral-400 coffee:text-[#866953]">
                    {t.users.noUsersFound}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const linkedProf = profiles.find((p) => p.id === user.profileId);
                  const isCurrent = user.id === currentUser.id;
                  const sharesLibrary = user.role === 'admin' || user.shareAdminLibrary !== false;
                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-neutral-50/70 coffee:hover:bg-[#F3ECE1] dark:hover:bg-neutral-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-medium text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="h-8 w-8 rounded-full flex items-center justify-center text-white text-[11px] font-bold shrink-0 shadow-2xs"
                            style={{ backgroundColor: linkedProf?.avatarColor || '#6F482C' }}
                          >
                            {(user.displayName || user.username).slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold">{user.displayName}</div>
                            {isCurrent && (
                              <span className="text-[10px] text-neutral-400 coffee:text-[#866953] block font-normal">
                                {t.users.currentAccountTag}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono font-medium text-neutral-800 coffee:text-[#3E2818] dark:text-neutral-200">
                        @{user.username}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                            user.role === 'admin'
                              ? 'text-amber-700 coffee:text-[#8C4A1F] dark:text-amber-300'
                              : 'text-neutral-700 coffee:text-[#5B402D] dark:text-neutral-300'
                          }`}
                        >
                          {user.role === 'admin' ? (
                            <Shield className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <UserIcon className="h-3.5 w-3.5 shrink-0" />
                          )}
                          {user.role === 'admin' ? t.auth.adminBadge : t.auth.userBadge}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                            sharesLibrary
                              ? 'text-neutral-800 coffee:text-[#4A2F1D] dark:text-neutral-200'
                              : 'text-neutral-500 coffee:text-[#866953] dark:text-neutral-400'
                          }`}
                        >
                          {sharesLibrary ? (
                            <Library className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <FolderLock className="h-3.5 w-3.5 shrink-0" />
                          )}
                          {sharesLibrary ? t.users.sharedLibraryShort : t.users.separateLibraryShort}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`text-xs font-medium whitespace-nowrap ${
                            user.mustChangePassword
                              ? 'text-amber-700 coffee:text-[#9A531C] dark:text-amber-400'
                              : 'text-emerald-700 coffee:text-[#466334] dark:text-emerald-400'
                          }`}
                        >
                          {user.mustChangePassword ? t.users.mustChangeLabel : t.users.activeLabel}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 hidden md:table-cell font-mono tabular-nums text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                        {formatShortDate(user.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(user)}
                            title={t.users.editUser}
                            className="p-1.5 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 hover:bg-neutral-100 coffee:hover:bg-[#E7DCCB] dark:hover:bg-neutral-800 text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-300 transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {!isCurrent && (
                            <button
                              type="button"
                              onClick={() => handleDelete(user)}
                              title={`${t.users.delete} ${user.username}`}
                              className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE USER MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-2xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-neutral-100 coffee:border-[#E8D8C6] dark:border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-neutral-900 coffee:bg-[#4A2F1D] text-white coffee:text-[#FBF7F0] dark:bg-neutral-100 dark:text-neutral-900 flex items-center justify-center font-bold">
                  <Plus className="h-4 w-4" />
                </div>
                <h3 className="font-display text-base font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                  {t.users.addUserBtn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-neutral-400 coffee:text-[#866953] hover:text-neutral-600 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 mb-1">
                    {t.users.username} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))}
                    placeholder="ivan"
                    className="w-full h-9 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 font-mono text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  />
                  <p className="text-[10px] text-neutral-400 coffee:text-[#866953] mt-1">
                    {t.users.usernameHint}
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 mb-1">
                    {t.users.displayName}
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={t.auth.displayNamePlaceholder}
                    className="w-full h-9 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  />
                  <p className="text-[10px] text-neutral-400 coffee:text-[#866953] mt-1">
                    {t.users.displayNameHint}
                  </p>
                </div>
              </div>

              {/* Password field with Generator & Show/Hide */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300">
                    {t.users.tempPassword} <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-[11px] text-neutral-600 coffee:text-[#6F482C] dark:text-neutral-300 hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-white inline-flex items-center gap-1 font-medium underline"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {t.users.generatePassword}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-9 pl-3 pr-10 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 font-mono text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 coffee:text-[#866953] hover:text-neutral-600 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 mb-1">
                    {t.users.role}
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full h-9 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  >
                    <option value="user">{t.users.roleReaderDesc}</option>
                    <option value="admin">{t.users.roleAdminDesc}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 mb-1">
                    {t.users.avatarColor}
                  </label>
                  <div className="flex items-center gap-1.5 h-9">
                    {AVATAR_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAvatarColor(c)}
                        style={{ backgroundColor: c }}
                        className={`h-6 w-6 rounded-full transition-transform ${
                          avatarColor === c
                            ? 'scale-125 ring-2 ring-offset-2 ring-neutral-900 coffee:ring-[#4A2F1D] dark:ring-white'
                            : 'hover:scale-110'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {role !== 'admin' && (
                <div className="rounded-xl bg-neutral-50 coffee:bg-[#F3ECE1] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shareAdminLibrary}
                      onChange={(e) => setShareAdminLibrary(e.target.checked)}
                      className="mt-0.5 rounded accent-neutral-900 coffee:accent-[#4A2F1D] dark:accent-neutral-200"
                    />
                    <div>
                      <span className="font-semibold text-neutral-800 coffee:text-[#2A1B10] dark:text-neutral-200 block">
                        {t.users.shareLibraryLabel}
                      </span>
                      <span className="text-[11px] text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 block mt-0.5 leading-relaxed">
                        {t.users.shareLibraryHint}
                      </span>
                    </div>
                  </label>
                </div>
              )}

              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requireChange}
                    onChange={(e) => setRequireChange(e.target.checked)}
                    className="rounded accent-neutral-900 coffee:accent-[#4A2F1D] dark:accent-neutral-200"
                  />
                  <span className="text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300">
                    {t.users.requireChange}
                  </span>
                </label>
              </div>

              {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neutral-100 coffee:border-[#E8D8C6] dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="h-9 px-3.5 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 hover:bg-neutral-50 coffee:hover:bg-[#EFE6D8] dark:hover:bg-neutral-800 text-neutral-700 coffee:text-[#5B402D] dark:text-neutral-300 font-medium"
                >
                  {t.catalog.cancel}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {t.users.createUser}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREDENTIALS SUCCESS CARD MODAL */}
      {credentialsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-2xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-2.5 text-emerald-600 coffee:text-[#4D5A36] dark:text-emerald-400">
              <Check className="h-5 w-5" />
              <h3 className="font-display text-base font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                {t.users.userAddedTitle}
              </h3>
            </div>

            <p className="text-xs text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 leading-relaxed">
              {t.users.successCreated}
            </p>

            <div className="rounded-xl bg-neutral-50 coffee:bg-[#F3ECE1] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 p-3.5 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-neutral-400 coffee:text-[#785B45] font-sans">{t.users.displayName}:</span>
                <span className="font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                  {credentialsModal.displayName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400 coffee:text-[#785B45] font-sans">{t.users.username}:</span>
                <span className="font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                  {credentialsModal.username}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400 coffee:text-[#785B45] font-sans">{t.users.tempPassword}:</span>
                <span className="font-semibold text-amber-700 coffee:text-[#8C4A1F] dark:text-amber-400">
                  {credentialsModal.password}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400 coffee:text-[#785B45] font-sans">{t.users.libraryColumn}:</span>
                <span className="font-sans font-semibold text-neutral-800 coffee:text-[#4A2F1D] dark:text-neutral-200">
                  {credentialsModal.role === 'admin' || credentialsModal.shareAdminLibrary
                    ? t.users.sharedLibraryShort
                    : t.users.separateLibraryShort}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleCopyCredentials(credentialsModal)}
                className="flex-1 h-9 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                {copiedNotice ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedNotice ? t.users.copied : t.users.copyCredentials}
              </button>
              <button
                type="button"
                onClick={() => setCredentialsModal(null)}
                className="h-9 px-4 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-xs font-medium text-neutral-700 coffee:text-[#5B402D] dark:text-neutral-300"
              >
                {t.users.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-2xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-neutral-100 coffee:border-[#E8D8C6] dark:border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-neutral-500 coffee:text-[#6F482C]" />
                <h3 className="font-display text-base font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                  {t.users.editUser} — @{editUser.username}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="text-neutral-400 coffee:text-[#866953] hover:text-neutral-600 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200 p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 mb-1">
                  {t.users.displayName}
                </label>
                <input
                  type="text"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block font-medium text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300 mb-1">
                  {t.users.role}
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full h-9 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                >
                  <option value="user">{t.auth.userBadge}</option>
                  <option value="admin">{t.auth.adminBadge}</option>
                </select>
              </div>

              {editRole !== 'admin' && (
                <div className="rounded-xl bg-neutral-50 coffee:bg-[#F3ECE1] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 p-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editShareLibrary}
                      onChange={(e) => setEditShareLibrary(e.target.checked)}
                      className="mt-0.5 rounded accent-neutral-900 coffee:accent-[#4A2F1D] dark:accent-neutral-200"
                    />
                    <div>
                      <span className="font-semibold text-neutral-800 coffee:text-[#2A1B10] dark:text-neutral-200 block">
                        {t.users.shareLibraryLabel}
                      </span>
                      <span className="text-[11px] text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 block mt-0.5 leading-relaxed">
                        {t.users.shareLibraryHint}
                      </span>
                    </div>
                  </label>
                </div>
              )}

              {/* Reset Password */}
              <div className="p-3.5 rounded-xl bg-neutral-50 coffee:bg-[#F3ECE1] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-neutral-800 coffee:text-[#2A1B10] dark:text-neutral-200">
                    {t.users.changePassword}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditPassword(generateFriendlyPassword());
                      setShowEditPassword(true);
                    }}
                    className="text-[11px] text-neutral-600 coffee:text-[#6F482C] dark:text-neutral-300 hover:underline inline-flex items-center gap-1"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {t.users.generatePassword}
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showEditPassword ? 'text' : 'password'}
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder={t.users.newPasswordPlaceholder}
                    className="w-full h-9 pl-3 pr-10 rounded-lg bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 font-mono text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword(!showEditPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 coffee:text-[#866953] hover:text-neutral-600 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200"
                  >
                    {showEditPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editRequireChange}
                    onChange={(e) => setEditRequireChange(e.target.checked)}
                    className="rounded accent-neutral-900 coffee:accent-[#4A2F1D] dark:accent-neutral-200"
                  />
                  <span className="text-neutral-700 coffee:text-[#4A2F1D] dark:text-neutral-300">
                    {t.users.requireChange}
                  </span>
                </label>
              </div>

              {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neutral-100 coffee:border-[#E8D8C6] dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditUser(null)}
                  className="h-9 px-3.5 rounded-lg border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 hover:bg-neutral-50 coffee:hover:bg-[#EFE6D8] dark:hover:bg-neutral-800 text-neutral-700 coffee:text-[#5B402D] dark:text-neutral-300 font-medium"
                >
                  {t.catalog.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="h-9 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {t.users.saveChanges}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
