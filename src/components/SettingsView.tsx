import React, { useState } from 'react';
import { LogOut, User, Volume2, VolumeX } from 'lucide-react';
import { t } from '../i18n/translations.ts';
import type { LanguageCode, UserProfile } from '../shared/types.ts';

interface SettingsViewProps {
  user: UserProfile;
  language: LanguageCode;
  busy: boolean;
  onUpdateProfile: (patch: Partial<Pick<UserProfile, 'name' | 'preferredLanguage' | 'soundNotifications' | 'darkTheme'>>) => Promise<void>;
  onLogout: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  language,
  busy,
  onUpdateProfile,
  onLogout,
}) => {
  const [name, setName] = useState(user.name);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length >= 2) {
      await onUpdateProfile({ name: name.trim() });
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      {/* User Profile */}
      <section className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#F3D882]">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#F5F2EA]">{t(language, 'profile')}</h2>
            <div className="text-xs text-[#9CA3AF]">{user.email}</div>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="flex flex-wrap gap-3">
          <input
            type="text"
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 min-w-[200px] min-h-[44px] px-3.5 rounded-xl bg-[#090A0D] border border-white/10 text-sm text-[#F5F2EA]"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] px-5 rounded-xl bg-[#D4AF37] text-[#070709] font-semibold text-xs hover:brightness-105"
          >
            Save Profile
          </button>
        </form>
      </section>

      {/* Preferences */}
      <section className="bg-[#111216] border border-[#D4AF37]/20 rounded-2xl divide-y divide-white/8">
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-[#F5F2EA]">{t(language, 'language')}</div>
            <div className="text-xs text-[#9CA3AF]">English · Afaan Oromo</div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090A0D] border border-white/10">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onUpdateProfile({ preferredLanguage: 'en' })}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                language === 'en' ? 'bg-[#D4AF37] text-[#070709]' : 'text-[#9CA3AF]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onUpdateProfile({ preferredLanguage: 'om' })}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                language === 'om' ? 'bg-[#D4AF37] text-[#070709]' : 'text-[#9CA3AF]'
              }`}
            >
              Afaan Oromo
            </button>
          </div>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {user.soundNotifications ? (
              <Volume2 className="w-5 h-5 text-[#D4AF37]" />
            ) : (
              <VolumeX className="w-5 h-5 text-[#6B7280]" />
            )}
            <div>
              <div className="text-sm font-medium text-[#F5F2EA]">{t(language, 'soundAlerts')}</div>
              <div className="text-xs text-[#9CA3AF]">Play audio alerts on trade executions and stops</div>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onUpdateProfile({ soundNotifications: !user.soundNotifications })}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold ${
              user.soundNotifications
                ? 'bg-[#D4AF37] text-[#070709]'
                : 'bg-[#090A0D] border border-white/10 text-[#9CA3AF]'
            }`}
          >
            {user.soundNotifications ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-[#F5F2EA]">{t(language, 'darkTheme')}</div>
            <div className="text-xs text-[#9CA3AF]">High-contrast obsidian & gold terminal surface</div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onUpdateProfile({ darkTheme: !user.darkTheme })}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold ${
              user.darkTheme
                ? 'bg-[#D4AF37] text-[#070709]'
                : 'bg-[#090A0D] border border-white/10 text-[#9CA3AF]'
            }`}
          >
            {user.darkTheme ? 'Obsidian Gold' : 'Carbon Dark'}
          </button>
        </div>
      </section>

      <button
        type="button"
        disabled={busy}
        onClick={() => void onLogout()}
        className="w-full min-h-[48px] rounded-2xl border border-red-500/35 bg-red-950/30 text-red-300 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-red-950/50"
      >
        <LogOut className="w-4 h-4" />
        {t(language, 'logout')}
      </button>
    </div>
  );
};
