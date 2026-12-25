import React from 'react';
import { AppTheme, TabScreen } from '../types/game';
import { sound } from '../services/sound';
import { Music, Palette, Settings, Volume2, VolumeX } from 'lucide-react';

interface HeaderProps {
  currentTheme: AppTheme;
  isDark: boolean;
  onThemeCycle: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  musicEnabled?: boolean;
  onToggleMusic?: () => void;
  onOpenAuth: () => void;
  onGoHome?: () => void;
  onOpenSettings?: () => void;
  onOpenTutorial?: () => void;
  activeTab?: TabScreen;
  isLoggedIn: boolean;
  userDisplayName?: string;
}

export const Header: React.FC<HeaderProps> = ({
  onThemeCycle,
  soundEnabled,
  onToggleSound,
  musicEnabled = true,
  onToggleMusic,
  onGoHome,
  onOpenSettings,
  onOpenTutorial,
  activeTab
}) => {
  const isSettingsOpen = activeTab === 'settings';
  const handleBrandTap = () => {
    sound.playClick();
    onGoHome?.();
  };

  return (
    <header
      className="sticky top-0 z-40 w-full border-b-2 px-3.5 pb-2.5 flex items-center justify-between gap-2"
      style={{
        backgroundColor: 'var(--header-bg)',
        borderColor: 'var(--border-subtle)',
        paddingTop: 'max(0.65rem, env(safe-area-inset-top))'
      }}
    >
      {/* Brand Lockup */}
      <button
        type="button"
        onClick={handleBrandTap}
        className="flex items-center gap-2 min-w-0 cursor-pointer active:scale-95 transition-transform"
      >
        <div
          className="w-9 h-9 rounded-2xl p-[2px] flex-shrink-0"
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
          className="font-display font-bold text-lg tracking-wide leading-none whitespace-nowrap"
          style={{ color: 'var(--text-main)' }}
        >
          XO ARENA
        </span>
      </button>

      {/* Clean Game Utility Controls */}
      <div className="flex items-center gap-1.5 flex-shrink-0">
        {onOpenTutorial && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenTutorial();
            }}
            aria-label="How to play"
            title="Help / Tutorial"
            className="w-9 h-9 rounded-2xl btn-3d-surface flex items-center justify-center cursor-pointer font-display font-bold text-sm"
            style={{ color: 'var(--accent-primary)' }}
          >
            ?
          </button>
        )}

        {onToggleMusic && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onToggleMusic();
            }}
            aria-label={musicEnabled ? 'Turn music off' : 'Turn music on'}
            title={musicEnabled ? 'Music On' : 'Music Off'}
            className="relative w-9 h-9 rounded-2xl btn-3d-surface flex items-center justify-center cursor-pointer"
            style={{ color: musicEnabled ? 'var(--accent-primary)' : 'var(--text-muted)' }}
          >
            <Music size={17} strokeWidth={2.5} />
            {!musicEnabled && (
              <span
                className="w-5 h-[2px] rounded-full rotate-45 absolute"
                style={{ backgroundColor: 'var(--text-muted)' }}
              />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onToggleSound();
          }}
          aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
          title={soundEnabled ? 'SFX On' : 'SFX Off'}
          className="w-9 h-9 rounded-2xl btn-3d-surface flex items-center justify-center cursor-pointer"
          style={{ color: soundEnabled ? 'var(--accent-primary)' : 'var(--text-muted)' }}
        >
          {soundEnabled ? <Volume2 size={18} strokeWidth={2.5} /> : <VolumeX size={18} strokeWidth={2.5} />}
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onThemeCycle();
          }}
          aria-label="Switch theme"
          className="w-9 h-9 rounded-2xl btn-3d-surface flex items-center justify-center cursor-pointer"
          style={{ color: 'var(--accent-primary)' }}
        >
          <Palette size={17} strokeWidth={2.5} />
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenSettings?.();
          }}
          aria-label="Settings"
          className={`w-9 h-9 rounded-2xl flex items-center justify-center cursor-pointer transition-all ${
            isSettingsOpen ? 'btn-3d text-white' : 'btn-3d-surface'
          }`}
          style={
            isSettingsOpen
              ? { backgroundColor: 'var(--accent-primary)' }
              : { color: 'var(--text-main)' }
          }
        >
          <Settings size={17} strokeWidth={2.5} />
        </button>
      </div>
    </header>
  );
};
