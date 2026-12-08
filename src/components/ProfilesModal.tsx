import { Check, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { LanguageCode } from '../i18n.ts';
import { translations } from '../i18n.ts';
import type { Profile } from '../types.ts';

interface ProfilesModalProps {
  profiles: Profile[];
  activeProfileId: string;
  onSelectProfile: (id: string) => void;
  onCreateProfile: (payload: {
    name: string;
    avatarColor: string;
    koreaderUsername: string;
    koreaderPasswordHash: string;
    dailyGoalMinutes: number;
  }) => Promise<void>;
  onDeleteProfile: (id: string) => Promise<void>;
  onClose: () => void;
  lang: LanguageCode;
}

const AVATAR_COLORS = ['#404040', '#0F766E', '#1D4ED8', '#B45309', '#9F1239', '#52525B'];

export function ProfilesModal({
  profiles,
  activeProfileId,
  onSelectProfile,
  onCreateProfile,
  onDeleteProfile,
  onClose,
  lang,
}: ProfilesModalProps) {
  const t = translations[lang];
  const [name, setName] = useState('');
  const [koreaderUsername, setKoreaderUsername] = useState('');
  const [koreaderPassword, setKoreaderPassword] = useState('bookheaven');
  const [dailyGoal, setDailyGoal] = useState(30);
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await onCreateProfile({
        name: name.trim(),
        avatarColor,
        koreaderUsername: (koreaderUsername.trim() || name.trim()).toLowerCase().replace(/\s+/g, ''),
        koreaderPasswordHash: koreaderPassword.trim() || 'bookheaven',
        dailyGoalMinutes: dailyGoal,
      });
      setName('');
      setKoreaderUsername('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-xl rounded-2xl bg-white dark:bg-[#1E1E1E] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <h2 className="font-display text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              {t.profiles.title}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {t.profiles.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          <div className="space-y-2.5">
            {profiles.map((profile) => {
              const isActive = profile.id === activeProfileId;
              return (
                <div
                  key={profile.id}
                  className={`flex items-center justify-between p-3.5 rounded-xl border ${
                    isActive
                      ? 'border-neutral-900 dark:border-neutral-300 bg-neutral-50 dark:bg-[#262626]'
                      : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#181818]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-10 w-10 rounded-full flex items-center justify-center text-xs font-semibold text-white shrink-0"
                      style={{ backgroundColor: profile.avatarColor }}
                    >
                      {profile.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                        {profile.name}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                        KOReader: @{profile.koreaderUsername} · {profile.dailyGoalMinutes}m/day
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isActive ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-neutral-900 dark:text-neutral-100">
                        <Check className="h-3.5 w-3.5" />
                        {t.profiles.active}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProfile(profile.id);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium hover:opacity-90"
                      >
                        {t.profiles.switchTo}
                      </button>
                    )}

                    {profiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(profile.id)}
                        aria-label={`Delete ${profile.name}`}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleCreate}
            className="pt-5 border-t border-neutral-200 dark:border-neutral-800 space-y-4"
          >
            <h3 className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {t.profiles.newProfile}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                  {t.profiles.name}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                  {t.profiles.koreaderUser}
                </label>
                <input
                  type="text"
                  value={koreaderUsername}
                  onChange={(e) => setKoreaderUsername(e.target.value)}
                  placeholder="auto from name"
                  className="w-full h-9 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm font-mono text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                  {t.profiles.koreaderPass}
                </label>
                <input
                  type="text"
                  value={koreaderPassword}
                  onChange={(e) => setKoreaderPassword(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm font-mono text-neutral-900 dark:text-neutral-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                  {t.profiles.dailyGoal}
                </label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={dailyGoal}
                  onChange={(e) => setDailyGoal(Number(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-neutral-50 dark:bg-[#141414] border border-neutral-200 dark:border-neutral-700 text-sm font-mono text-neutral-900 dark:text-neutral-100"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                {AVATAR_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAvatarColor(color)}
                    aria-label={`Select color ${color}`}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      avatarColor === color ? 'ring-2 ring-offset-2 ring-neutral-600 scale-110' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={creating || !name.trim()}
                className="h-9 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {t.profiles.create}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
