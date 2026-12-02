import React from 'react';
import { AppTheme } from '../types/game';
import { sound } from '../services/sound';
import { Check, LogOut, Mail, Moon, Palette, RotateCcw, Smartphone, Volume2 } from 'lucide-react';

interface SettingsScreenProps {
  currentTheme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
  isDark: boolean;
  onToggleDark: (dark: boolean) => void;
  soundEnabled: boolean;
  onToggleSound: (enabled: boolean) => void;
  hapticsEnabled: boolean;
  onToggleHaptics: (enabled: boolean) => void;
  onResetData: () => void;
  onSignOut: () => void;
  isLoggedIn: boolean;
  isGuest?: boolean;
}

const THEME_OPTIONS: {
  id: AppTheme;
  name: string;
  swatchA: string;
  swatchB: string;
  bgPreview: string;
}[] = [
  { id: 'crimson', name: 'Arcade Berry', swatchA: '#ff3b5c', swatchB: '#2563eb', bgPreview: '#fff0f3' },
  { id: 'ocean', name: 'Sky Kingdom', swatchA: '#0ea5e9', swatchB: '#ff6b35', bgPreview: '#e4f4ff' },
  { id: 'emerald', name: 'Jungle Quest', swatchA: '#10b981', swatchB: '#f97316', bgPreview: '#e3fbef' },
  { id: 'light', name: 'Playroom', swatchA: '#4f46e5', swatchB: '#ff3b5c', bgPreview: '#f5f7ff' },
  { id: 'neon', name: 'Cyber Arcade', swatchA: '#a855f7', swatchB: '#22d3ee', bgPreview: '#130b2d' },
  { id: 'black', name: 'Obsidian Pro', swatchA: '#f59e0b', swatchB: '#fb7185', bgPreview: '#101016' }
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  currentTheme,
  onThemeChange,
  isDark,
  onToggleDark,
  soundEnabled,
  onToggleSound,
  hapticsEnabled,
  onToggleHaptics,
  onResetData,
  onSignOut,
  isLoggedIn,
  isGuest
}) => {
  const isAlwaysDarkTheme = currentTheme === 'neon' || currentTheme === 'black';

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-200">
      {/* Visual Theme Swatch Grid */}
      <div className="card-3d rounded-[26px] p-4.5 flex flex-col gap-3.5">
        <div className="flex items-center gap-2">
          <Palette size={20} strokeWidth={2.5} style={{ color: 'var(--accent-primary)' }} />
          <h3 className="font-display font-bold text-lg" style={{ color: 'var(--text-main)' }}>
            Game Themes
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {THEME_OPTIONS.map((t) => {
            const active = currentTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  onThemeChange(t.id);
                }}
                className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-2 text-left transition-all cursor-pointer active:scale-95 ${
                  active ? 'shadow-sm' : ''
                }`}
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)'
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl border flex items-center justify-center gap-0.5 flex-shrink-0"
                    style={{ backgroundColor: t.bgPreview, borderColor: 'rgba(128,128,128,0.25)' }}
                  >
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: t.swatchA }} />
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: t.swatchB }} />
                  </div>
                  <span className="font-display font-bold text-xs truncate" style={{ color: 'var(--text-main)' }}>
                    {t.name}
                  </span>
                </div>
                {active && (
                  <span
                    className="w-5 h-5 rounded-full text-white flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sound, Dark Mode & Haptics */}
      <div className="card-3d rounded-[26px] p-4.5 flex flex-col gap-3">
        {/* Dark Mode Toggle */}
        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--accent-primary)' }}
            >
              <Moon size={19} strokeWidth={2.5} />
            </div>
            <div>
              <div className="font-display font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                Dark Mode
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                {isAlwaysDarkTheme ? 'Built into this theme' : 'Night-friendly colors'}
              </div>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={isAlwaysDarkTheme ? true : isDark}
              disabled={isAlwaysDarkTheme}
              onChange={(e) => {
                sound.playClick();
                onToggleDark(e.target.checked);
              }}
              className="sr-only peer"
            />
            <div className="w-12 h-7 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-[22px] after:w-[22px] after:transition-all peer-checked:bg-[var(--accent-primary)] peer-disabled:opacity-60" />
          </label>
        </div>

        <div className="h-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

        {/* Sound FX */}
        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--accent-primary)' }}
            >
              <Volume2 size={19} strokeWidth={2.5} />
            </div>
            <div>
              <div className="font-display font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                Sound Effects
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Game pops & victory music
              </div>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => {
                sound.playClick();
                onToggleSound(e.target.checked);
              }}
              className="sr-only peer"
            />
            <div className="w-12 h-7 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-[22px] after:w-[22px] after:transition-all peer-checked:bg-[var(--accent-primary)]" />
          </label>
        </div>

        <div className="h-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

        {/* Haptics */}
        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--accent-primary)' }}
            >
              <Smartphone size={19} strokeWidth={2.5} />
            </div>
            <div>
              <div className="font-display font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                Vibration
              </div>
              <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Tap feedback on moves
              </div>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={hapticsEnabled}
              onChange={(e) => {
                sound.playClick();
                onToggleHaptics(e.target.checked);
              }}
              className="sr-only peer"
            />
            <div className="w-12 h-7 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-[22px] after:w-[22px] after:transition-all peer-checked:bg-[var(--accent-primary)]" />
          </label>
        </div>
      </div>

      {/* Support & Account */}
      <div className="card-3d rounded-[26px] p-4.5 flex flex-col gap-2.5">
        <a
          href="mailto:anmolpreetsingh47902@gmail.com?subject=XO%20Arena%20Support%20%2F%20Feedback&body=Hi%20PBX,%0A%0AI%20am%20reaching%20out%20regarding%20XO%20Arena..."
          onClick={() => sound.playClick()}
          className="w-full h-11 rounded-2xl btn-3d text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer no-underline"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <Mail size={17} strokeWidth={2.5} />
          <span>Contact Support</span>
        </a>

        {(isLoggedIn || isGuest) && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onSignOut();
            }}
            className="w-full h-11 rounded-2xl btn-3d-surface font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            style={{ color: isGuest ? '#f59e0b' : 'var(--text-main)' }}
          >
            <LogOut size={17} strokeWidth={2.5} />
            <span>{isGuest ? 'Exit Guest Session' : 'Sign Out'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onResetData();
          }}
          className="w-full h-11 rounded-2xl border-2 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}
        >
          <RotateCcw size={15} strokeWidth={2.5} />
          <span>Reset Local Stats</span>
        </button>
      </div>

      <div className="text-center text-[11px] font-display font-semibold tracking-wider py-2" style={{ color: 'var(--text-muted)' }}>
        XO ARENA v1.0.0 · MADE BY PBX
      </div>
    </div>
  );
};
