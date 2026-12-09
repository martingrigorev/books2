import { Eye, EyeOff, KeyRound, Lock, UserPlus } from 'lucide-react';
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

  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('admin');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError(t.auth.minChars);
      return;
    }
    if (password !== confirmPassword) {
      setError(t.auth.mismatch);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BooksApp',
        },
        body: JSON.stringify({
          username: username.trim().toLowerCase(),
          displayName: displayName.trim() || username.trim(),
          password,
        }),
      });
      const data = (await res.json()) as { token?: string; user?: PublicUser; error?: string };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Registration failed');
        return;
      }
      onAuthenticated(data.token, data.user, false);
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
    <div className="min-h-screen flex items-center justify-center p-4 bg-neutral-100 coffee:bg-[#F3ECE1] dark:bg-[#121212]">
      <div className="relative w-full max-w-md rounded-2xl bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 shadow-2xl p-6 sm:p-7 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandBooksIcon className="h-7 w-7 shrink-0" />
            <span className="font-display text-lg font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
              {t.brand}
            </span>
          </div>

          <LanguageDropdown lang={lang} onSetLang={onSetLang} align="right" />
        </div>

        {isFirstStart ? (
          <form onSubmit={handleBootstrapAdmin} className="space-y-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                <KeyRound className="h-3.5 w-3.5" />
                admin
              </div>
              <h1 className="font-display text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                {t.auth.firstStartTitle}
              </h1>
              <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 leading-relaxed">
                {t.auth.firstStartDesc}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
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
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                {t.auth.confirmPassword}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
              />
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-sm font-medium disabled:opacity-50"
            >
              {t.auth.setAndContinue}
            </button>
          </form>
        ) : isForcedChange ? (
          <form onSubmit={handleForceChangePassword} className="space-y-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400">
                <Lock className="h-3.5 w-3.5" />
                {mustChangeUser?.username}
              </div>
              <h1 className="font-display text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                {t.auth.changePassTitle}
              </h1>
              <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 leading-relaxed">
                {t.auth.changePassDesc}
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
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
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                {t.auth.confirmPassword}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
              />
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-sm font-medium disabled:opacity-50"
            >
              {t.auth.updatePasswordBtn}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {authStatus.allowRegistration && (
              <div className="flex rounded-lg bg-neutral-100 coffee:bg-[#EFE6D8] dark:bg-[#121212] p-1 border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-800 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('login');
                    setError('');
                  }}
                  className={`flex-1 py-1.5 rounded-md transition-colors ${
                    activeTab === 'login'
                      ? 'bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 shadow-xs'
                      : 'text-neutral-500 coffee:text-[#785B45] hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200'
                  }`}
                >
                  {t.auth.signInBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('register');
                    setError('');
                  }}
                  className={`flex-1 py-1.5 rounded-md transition-colors ${
                    activeTab === 'register'
                      ? 'bg-white coffee:bg-[#FBF7F0] dark:bg-[#1E1E1E] text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100 shadow-xs'
                      : 'text-neutral-500 coffee:text-[#785B45] hover:text-neutral-900 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200'
                  }`}
                >
                  {t.auth.registerTitle}
                </button>
              </div>
            )}

            {activeTab === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1">
                  <h1 className="font-display text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                    {t.auth.loginTitle}
                  </h1>
                  <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 leading-relaxed">
                    {t.auth.loginDesc}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                    {t.auth.username}
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                    {t.auth.password}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-10 pl-3 pr-10 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 coffee:text-[#866953] hover:text-neutral-600 coffee:hover:text-[#2A1B10] dark:hover:text-neutral-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-sm font-medium disabled:opacity-50"
                >
                  {t.auth.signInBtn}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-1">
                  <h1 className="font-display text-xl font-semibold text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100">
                    {t.auth.registerTitle}
                  </h1>
                  <p className="text-xs text-neutral-500 coffee:text-[#785B45] dark:text-neutral-400 leading-relaxed">
                    {t.auth.registerDesc}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                    {t.auth.username}
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))}
                    placeholder="reader"
                    className="w-full h-10 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm font-mono text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                    {t.users.displayName}
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={t.auth.displayNamePlaceholder}
                    className="w-full h-10 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                    {t.auth.password}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.minChars}
                    className="w-full h-10 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 coffee:text-[#5B402D] dark:text-neutral-400 mb-1">
                    {t.auth.confirmPassword}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-neutral-50 coffee:bg-[#F5EEE3] dark:bg-[#141414] border border-neutral-200 coffee:border-[#DECBB5] dark:border-neutral-700 text-sm text-neutral-900 coffee:text-[#2A1B10] dark:text-neutral-100"
                  />
                </div>

                {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 coffee:bg-[#4A2F1D] coffee:hover:bg-[#3A2415] dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white coffee:text-[#FBF7F0] dark:text-neutral-900 text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  {t.auth.signUpBtn}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
