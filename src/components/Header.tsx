import React, { useRef } from 'react';
import { AppTheme, TabScreen } from '../types/game';
import { sound } from '../services/sound';
import { Palette, Settings, Volume2, VolumeX } from 'lucide-react';

interface HeaderProps {
  currentTheme: AppTheme;
  isDark: boolean;
  onThemeCycle: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenAuth: () => void;
  onGoHome?: () => void;
  onOpenSettings?: () => void;
  onHiddenAdminTap?: () => void;
  activeTab?: TabScreen;
  isLoggedIn: boolean;
  userDisplayName?: string;
}

const ADMIN_TAP_COUNT = 7;
const ADMIN_TAP_WINDOW_MS = 4000;

export const Header: React.FC<HeaderProps> = ({
  onThemeCycle,
  soundEnabled,
  onToggleSound,
  onGoHome,
  onOpenSettings,
  onHiddenAdminTap,
  activeTab
}) => {
  const isSettingsOpen = activeTab === 'settings';
  const adminTapTimesRef = useRef<number[]>([]);

  const handleBrandTap = () => {
    sound.playClick();
    if (onHiddenAdminTap) {
      const now = Date.now();
      const recent = adminTapTimesRef.current.filter((t) => now - t <= ADMIN_TAP_WINDOW_MS);
      recent.push(now);
      if (recent.length >= ADMIN_TAP_COUNT) {
        adminTapTimesRef.current = [];
        onHiddenAdminTap();
        return;
      }
      adminTapTimesRef.current = recent;
    }
    onGoHome?.();
  };

  return (
    <header
      className="sticky top-0 z-40 w-full border-b-2 px-4 pb-2.5 flex items-center justify-between gap-3"
      style={{
        backgroundColor: 'var(--header-bg)',
        borderColor: 'var(--border-subtle)',
        paddingTop: 'max(0.65rem, env(safe-area-inset-top))'
      }}
    >
      {/* Brand Lockup (7 taps within 4 seconds opens hidden Admin PIN Login) */}
      <button
        type="button"
        onClick={handleBrandTap}
        className="flex items-center gap-2.5 min-w-0 cursor-pointer active:scale-95 transition-transform"
      >
        <div
          className="w-10 h-10 rounded-2xl p-[2px] flex-shrink-0"
          style={{
            background: 'linear-gradient(135deg, var(--player-x), var(--player-o))'
          }}
        >
          <img
            src="/icon.png"
            alt="XO Arena"
            className="w-full h-full object-cover rounded-[13px]"
          />
        </div>
        <span
          className="font-display font-bold text-xl tracking-wide leading-none whitespace-nowrap"
          style={{ color: 'var(--text-main)' }}
        >
          XO ARENA
        </span>
      </button>

      {/* Clean Game Utility Controls */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onToggleSound();
          }}
          aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
          className="w-10 h-10 rounded-2xl btn-3d-surface flex items-center justify-center cursor-pointer"
          style={{ color: soundEnabled ? 'var(--accent-primary)' : 'var(--text-muted)' }}
        >
          {soundEnabled ? <Volume2 size={19} strokeWidth={2.5} /> : <VolumeX size={19} strokeWidth={2.5} />}
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onThemeCycle();
          }}
          aria-label="Switch theme"
          className="w-10 h-10 rounded-2xl btn-3d-surface flex items-center justify-center cursor-pointer"
          style={{ color: 'var(--accent-primary)' }}
        >
          <Palette size={19} strokeWidth={2.5} />
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenSettings?.();
          }}
          aria-label="Settings"
          className={`w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer transition-all ${
            isSettingsOpen ? 'btn-3d text-white' : 'btn-3d-surface'
          }`}
          style={
            isSettingsOpen
              ? { backgroundColor: 'var(--accent-primary)' }
              : { color: 'var(--text-main)' }
          }
        >
          <Settings size={19} strokeWidth={2.5} />
        </button>
      </div>
    </header>
  );
};
