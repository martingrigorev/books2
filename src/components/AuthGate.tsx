import { KeyRound, Lock } from 'lucide-react';
import { useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { AuthStatusResponse, PublicUser } from '../types.ts';
import { BrandBooksIcon } from './AppIcons.tsx';
import { LanguageDropdown } from './LanguageDropdown.tsx';

interface AuthGateProps {
  authStatus: AuthStatusResponse;
  mustChangeUser: PublicUser | null;
  authToken: string | null;
  onAuthenticated: (token: string, user: PublicUser, mustChange: boolean) => void;
  onPasswordChanged: (user: PublicUser, token?: string) => void;
  lang: LanguageCode;
  onSetLang: (lang: LanguageCode) => void;
}

export function AuthGate({
  authStatus,
  mustChangeUser,
  authToken,
  onAuthenticated,
  onPasswordChanged,
  lang,
  onSetLang,
}: AuthGateProps) {
  const t = translations[lang];

  const isFirstStart = !authStatus.adminConfigured && !authStatus.envAdminOverride && !mustChangeUser;
  const isForcedChange = Boolean(mustChangeUser);

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleBootstrapAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError(t.auth.minChars);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.auth.mismatch);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BooksApp',
        },
        body: JSON.stringify({ password: newPassword }),
      });
      const data = (await res.json()) as { token?: string; user?: PublicUser; error?: string };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Setup failed');
        return;
      }
      onAuthenticated(data.token, data.user, false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BooksApp',
        },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: PublicUser;
        mustChangePassword?: boolean;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Login failed');
        return;
      }
      onAuthenticated(data.token, data.user, Boolean(data.mustChangePassword));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForceChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError(t.auth.minChars);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t.auth.mismatch);
      return;
    }
    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BooksApp',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ newPassword }),
      });
      const data = (await res.json()) as { token?: string; user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || 'Failed to update password');
        return;
      }
      onPasswordChanged(data.user, data.token);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-neutral-100 dark:bg-[#121212]">
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 shadow-2xl p-6 sm:p-7 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandBooksIcon className="h-7 w-7 shrink-0" />
            <span className="font-display text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              {t.brand}
            </span>
          </div>

          <LanguageDropdown lang={lang} onSetLang={onSetLang} align="right" />
        </div>

        {isFirstStart ? (
          <form onSubmit={handleBootstrapAdmin} className="space-y-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                <KeyRound className="h-3.5 w-3.5" />
                admin
              </div>
              <h1 className="font-display text-xl font-semibold text-neutral-900 dark:text-neutral-100">
                {t.auth.firstStartTitle}
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {t.auth.firstStartDesc}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                {t.auth.newPassword}
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoFocus
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t.auth.minChars}
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                {t.auth.confirmPassword}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
              />
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-sm font-medium disabled:opacity-50"
            >
              {t.auth.setAndContinue}
            </button>
          </form>
        ) : isForcedChange ? (
          <form onSubmit={handleForceChangePassword} className="space-y-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                <Lock className="h-3.5 w-3.5" />
                {mustChangeUser?.username}
              </div>
              <h1 className="font-display text-xl font-semibold text-neutral-900 dark:text-neutral-100">
                {t.auth.changePassTitle}
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {t.auth.changePassDesc}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                {t.auth.newPassword}
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoFocus
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t.auth.minChars}
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                {t.auth.confirmPassword}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
              />
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-sm font-medium disabled:opacity-50"
            >
              {t.auth.updatePasswordBtn}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1">
              <h1 className="font-display text-xl font-semibold text-neutral-900 dark:text-neutral-100">
                {t.auth.loginTitle}
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {t.auth.loginDesc}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                {t.auth.username}
              </label>
              <input
                type="text"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                {t.auth.password}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
              />
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-sm font-medium disabled:opacity-50"
            >
              {t.auth.signInBtn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
