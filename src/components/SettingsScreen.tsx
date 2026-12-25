import React from 'react';
import { AppTheme } from '../types/game';
import { getPremiumRemainingDays } from '../services/firebase';
import { sound } from '../services/sound';
import { Check, CheckCircle2, Crown, LogOut, Mail, Moon, Music, Palette, RotateCcw, ShieldCheck, Smartphone, Sun, Volume2 } from 'lucide-react';

interface SettingsScreenProps {
  currentTheme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
  isDark: boolean;
  onToggleDark: (dark: boolean) => void;
  soundEnabled: boolean;
  onToggleSound: (enabled: boolean) => void;
  musicEnabled: boolean;
  onToggleMusic: (enabled: boolean) => void;
  musicVolume: number;
  onMusicVolumeChange: (volume: number) => void;
  hapticsEnabled: boolean;
  onToggleHaptics: (enabled: boolean) => void;
  onResetData: () => void;
  onSignOut: () => void;
  isLoggedIn: boolean;
  isGuest?: boolean;
  isPremium?: boolean;
  premiumExpiry?: number | null;
  premiumPrice?: number;
  upgradeStatus?: 'pending' | 'approved' | 'rejected' | null;
  onOpenUpgrade: () => void;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
}

const THEME_OPTIONS: {
  id: AppTheme;
  name: string;
  swatchA: string;
  swatchB: string;
  lightBg: string;
  darkBg: string;
}[] = [
  { id: 'crimson', name: 'Ruby Rose', swatchA: '#e11d48', swatchB: '#2563eb', lightBg: '#fff0f4', darkBg: '#24111b' },
  { id: 'ocean', name: 'Sapphire Sky', swatchA: '#0284c7', swatchB: '#f97316', lightBg: '#eaf5ff', darkBg: '#0f253d' },
  { id: 'emerald', name: 'Emerald Mint', swatchA: '#059669', swatchB: '#ea580c', lightBg: '#e7faf0', darkBg: '#0d2a20' },
  { id: 'light', name: 'Royal Indigo', swatchA: '#4f46e5', swatchB: '#e11d48', lightBg: '#f5f7fc', darkBg: '#161e34' },
  { id: 'neon', name: 'Amethyst', swatchA: '#7c3aed', swatchB: '#0891b2', lightBg: '#f3edff', darkBg: '#1c123a' },
  { id: 'black', name: 'Carbon Gold', swatchA: '#d97706', swatchB: '#e11d48', lightBg: '#f6f2ea', darkBg: '#16161f' }
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  currentTheme,
  onThemeChange,
  isDark,
  onToggleDark,
  soundEnabled,
  onToggleSound,
  musicEnabled,
  onToggleMusic,
  musicVolume,
  onMusicVolumeChange,
  hapticsEnabled,
  onToggleHaptics,
  onResetData,
  onSignOut,
  isLoggedIn,
  isGuest,
  isPremium,
  premiumExpiry,
  premiumPrice = 49,
  upgradeStatus,
  onOpenUpgrade,
  isAdmin,
  onOpenAdmin
}) => {
  const remainingDays = isPremium ? getPremiumRemainingDays(premiumExpiry) : 0;

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-200">
      {/* Ad-Free Upgrade Card */}
      <div className="card-3d rounded-[26px] p-4.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
            style={{
              background: isPremium
                ? 'linear-gradient(135deg, #22c55e, #16a34a)'
                : 'linear-gradient(135deg, #f59e0b, #ea580c)',
              boxShadow: isPremium ? '0 4px 0 #15803d' : '0 4px 0 #b45309'
            }}
          >
            {isPremium ? <CheckCircle2 size={21} strokeWidth={2.5} /> : <Crown size={21} strokeWidth={2.5} />}
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm truncate" style={{ color: 'var(--text-main)' }}>
              {isPremium ? 'Ad-Free Pass Active' : 'Upgrade Ad-Free'}
            </div>
            <div className="text-[11px] font-medium truncate" style={{ color: 'var(--text-muted)' }}>
              {isPremium
                ? `Zero ads · ${remainingDays} day${remainingDays === 1 ? '' : 's'} remaining`
                : upgradeStatus === 'pending'
                ? 'Payment verification pending'
                : `₹${premiumPrice} · 30 days ad-free`}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenUpgrade();
          }}
          className="h-10 px-3.5 rounded-xl btn-3d text-white font-display font-bold text-xs flex-shrink-0 cursor-pointer"
          style={{
            background: isPremium
              ? 'linear-gradient(135deg, #22c55e, #16a34a)'
              : 'linear-gradient(135deg, #f59e0b, #ea580c)',
            ['--btn-ledge' as any]: isPremium ? '#15803d' : '#b45309'
          }}
        >
          {isPremium ? 'Active' : upgradeStatus === 'pending' ? 'Status' : 'Upgrade'}
        </button>
      </div>

      {/* Admin Center Card (Authorized Admin Only) */}
      {isAdmin && (
        <div className="card-3d rounded-[26px] p-4.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
              style={{
                background: 'linear-gradient(135deg, #2563eb, #0284c7)',
                boxShadow: '0 4px 0 #1e3a8a'
              }}
            >
              <ShieldCheck size={21} strokeWidth={2.5} />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm truncate" style={{ color: 'var(--text-main)' }}>
                Admin Center
              </div>
              <div className="text-[11px] font-medium truncate" style={{ color: 'var(--text-muted)' }}>
                Live Control & Requests
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenAdmin?.();
            }}
            className="h-10 px-3.5 rounded-xl btn-3d text-white font-display font-bold text-xs flex-shrink-0 cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, #2563eb, #0284c7)',
              ['--btn-ledge' as any]: '#1e3a8a'
            }}
          >
            Open
          </button>
        </div>
      )}

      {/* Appearance: Light / Dark Mode Instant Switcher + 6 Pro Themes */}
      <div className="card-3d rounded-[26px] p-4.5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette size={20} strokeWidth={2.5} style={{ color: 'var(--accent-primary)' }} />
            <h3 className="font-display font-bold text-lg" style={{ color: 'var(--text-main)' }}>
              Themes
            </h3>
          </div>

          {/* Crisp Light / Dark Segmented Toggle (Works on ALL 6 Themes!) */}
          <div
            className="flex items-center p-1 rounded-xl border-2 gap-1"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)'
            }}
          >
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onToggleDark(false);
              }}
              className={`px-2.5 h-8 rounded-lg text-xs font-display font-bold flex items-center gap-1 cursor-pointer transition-all ${
                !isDark ? 'text-white shadow-sm' : ''
              }`}
              style={
                !isDark
                  ? { backgroundColor: 'var(--accent-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Sun size={14} strokeWidth={2.5} />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onToggleDark(true);
              }}
              className={`px-2.5 h-8 rounded-lg text-xs font-display font-bold flex items-center gap-1 cursor-pointer transition-all ${
                isDark ? 'text-white shadow-sm' : ''
              }`}
              style={
                isDark
                  ? { backgroundColor: 'var(--accent-primary)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              <Moon size={14} strokeWidth={2.5} />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {THEME_OPTIONS.map((t) => {
            const active = currentTheme === t.id;
            const previewBg = isDark ? t.darkBg : t.lightBg;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  onThemeChange(t.id);
                }}
                className="p-3 rounded-2xl border-2 flex items-center justify-between gap-2 text-left transition-all cursor-pointer active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)'
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl border flex items-center justify-center gap-0.5 flex-shrink-0"
                    style={{ backgroundColor: previewBg, borderColor: 'rgba(128,128,128,0.28)' }}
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

      {/* Sound & Vibration Controls */}
      <div className="card-3d rounded-[26px] p-4.5 flex flex-col gap-3">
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
                Moves, victory & defeat audio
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

        {/* Background Theme Music */}
        <div className="flex flex-col gap-2.5 py-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  color: musicEnabled ? 'var(--accent-primary)' : 'var(--text-muted)'
                }}
              >
                <Music size={19} strokeWidth={2.5} />
              </div>
              <div>
                <div className="font-display font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                  Background Music
                </div>
                <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  {musicEnabled ? `Theme song · ${Math.round(musicVolume * 100)}% volume` : 'Music turned off'}
                </div>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={musicEnabled}
                onChange={(e) => {
                  sound.playClick();
                  onToggleMusic(e.target.checked);
                }}
                className="sr-only peer"
              />
              <div className="w-12 h-7 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-[22px] after:w-[22px] after:transition-all peer-checked:bg-[var(--accent-primary)]" />
            </label>
          </div>

          <div className="flex items-center gap-3 pl-[52px]">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(musicVolume * 100)}
              onChange={(e) => onMusicVolumeChange(Number(e.target.value) / 100)}
              aria-label="Background music volume"
              className="flex-1 h-2 rounded-full cursor-pointer accent-[var(--accent-primary)]"
            />
            <span
              className="w-9 text-right text-[11px] font-mono font-bold tabular-nums"
              style={{ color: musicEnabled ? 'var(--text-main)' : 'var(--text-muted)' }}
            >
              {Math.round(musicVolume * 100)}%
            </span>
          </div>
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
                Tactile moves & defeat buzz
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
          className="w-full h-11 rounded-2xl btn-3d text-white font-display font-bold text-sm no-underline flex items-center justify-center gap-2"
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
            className="w-full h-11 rounded-2xl btn-3d-surface font-display font-bold text-sm flex items-center justify-center gap-2"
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

      <div
        className="w-full text-center text-[11px] font-display font-semibold tracking-wider py-2"
        style={{ color: 'var(--text-muted)' }}
      >
        XO ARENA v1.2.0 · MADE BY PBX
      </div>
    </div>
  );
};
