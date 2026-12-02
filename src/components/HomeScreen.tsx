import React from 'react';
import { UserProfile } from '../types/game';
import { calculateLevelInfo } from '../services/storage';
import { sound } from '../services/sound';
import { PieceO, PieceX } from './GamePieces';
import { Bot, ChevronRight, Lock, Swords, Users, Zap } from 'lucide-react';

interface HomeScreenProps {
  profile: UserProfile;
  onLaunchComputer: () => void;
  onLaunchLocal: () => void;
  onLaunchOnline: () => void;
  onOpenProfile: () => void;
  onOpenAuth?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  onLaunchComputer,
  onLaunchLocal,
  onLaunchOnline,
  onOpenProfile,
  onOpenAuth
}) => {
  const levelInfo = calculateLevelInfo(profile.xp);
  const isGuest = Boolean(profile.isGuest || !profile.numericUid);

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-200">
      {/* Compact Player Progress Strip (Tap to view full Stats, Avatar & History in Profile) */}
      <button
        type="button"
        onClick={() => {
          sound.playClick();
          onOpenProfile();
        }}
        className="w-full card-3d rounded-3xl p-3.5 flex items-center gap-3.5 text-left cursor-pointer active:translate-y-[2px] transition-transform"
      >
        <div
          className="w-14 h-14 rounded-2xl p-[2.5px] flex-shrink-0"
          style={{
            background: 'linear-gradient(135deg, var(--player-x), var(--player-o))'
          }}
        >
          <div
            className="w-full h-full rounded-[13px] flex items-center justify-center overflow-hidden"
            style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
          >
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-3xl leading-none">{profile.avatarEmoji || '🤖'}</span>
            )}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span
              className="font-display font-bold text-lg leading-tight truncate"
              style={{ color: 'var(--text-main)' }}
            >
              {profile.displayName || 'Player'}
            </span>
            <span
              className="font-display font-bold text-xs tracking-wide px-2.5 py-0.5 rounded-xl text-white flex-shrink-0"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              LVL {levelInfo.level}
            </span>
          </div>

          {/* Slim Colorful XP Bar */}
          <div className="mt-2 flex items-center gap-2">
            <div
              className="flex-1 h-2.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(8, levelInfo.progress)}%`,
                  background: 'linear-gradient(90deg, var(--player-x), var(--player-o))'
                }}
              />
            </div>
            <span className="text-[11px] font-mono font-bold tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {isGuest ? 'Guest' : `#${profile.numericUid}`}
            </span>
          </div>
        </div>

        <ChevronRight size={20} strokeWidth={2.5} style={{ color: 'var(--text-muted)' }} className="flex-shrink-0" />
      </button>

      {/* Main Arcade Hero Stage — Dominant Focal Anchor */}
      <div
        className="card-3d rounded-[30px] p-6 relative overflow-hidden flex flex-col items-center text-center"
        style={{
          background: 'linear-gradient(160deg, var(--bg-card) 0%, var(--bg-surface-elevated) 100%)'
        }}
      >
        {/* Sculpted 3D X vs O Showcase */}
        <div className="flex items-center justify-center gap-5 mb-4 mt-1">
          <div className="w-16 h-16 rounded-2xl tile-3d flex items-center justify-center float-gentle">
            <PieceX size="66%" />
          </div>
          <span
            className="font-display font-bold text-xl tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            VS
          </span>
          <div
            className="w-16 h-16 rounded-2xl tile-3d flex items-center justify-center float-gentle"
            style={{ animationDelay: '0.9s' }}
          >
            <PieceO size="66%" />
          </div>
        </div>

        <h2
          className="font-display font-bold text-2xl tracking-wide leading-tight"
          style={{ color: 'var(--text-main)' }}
        >
          Ready to Play?
        </h2>
        <p className="text-xs font-semibold mt-1 mb-5" style={{ color: 'var(--text-muted)' }}>
          {isGuest ? 'Sign in to battle players live' : 'Challenge real players worldwide'}
        </p>

        {/* Big Chunky 3D Primary CTA */}
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            if (isGuest && onOpenAuth) {
              onOpenAuth();
            } else {
              onLaunchOnline();
            }
          }}
          className="w-full h-14 rounded-2xl btn-3d text-white font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2.5 cursor-pointer"
          style={{
            background: isGuest
              ? 'linear-gradient(135deg, #f59e0b, #ea580c)'
              : 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
            ['--btn-ledge' as any]: isGuest ? '#b45309' : 'var(--accent-primary-dark)'
          }}
        >
          {isGuest ? <Lock size={20} strokeWidth={2.6} /> : <Swords size={22} strokeWidth={2.6} />}
          <span>{isGuest ? 'Sign In & Play Online' : 'Play Online Battle'}</span>
          {!isGuest && <Zap size={18} strokeWidth={2.6} className="opacity-90" />}
        </button>
      </div>

      {/* 2-Column Chunky 3D Offline Game Tiles (Instant 1-Tap Play for Kids) */}
      <div className="grid grid-cols-2 gap-3.5">
        {/* VS Bot */}
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onLaunchComputer();
          }}
          className="card-3d rounded-[26px] p-4 flex flex-col items-center text-center gap-3 cursor-pointer active:translate-y-[3px] transition-transform"
        >
          <div
            className="w-15 h-15 rounded-2xl btn-3d flex items-center justify-center text-white"
            style={{
              background: 'linear-gradient(135deg, var(--player-x), #fb7185)',
              ['--btn-ledge' as any]: 'var(--player-x-dark)'
            }}
          >
            <Bot size={30} strokeWidth={2.4} />
          </div>
          <div>
            <div className="font-display font-bold text-base leading-tight" style={{ color: 'var(--text-main)' }}>
              VS Bot
            </div>
            <div className="text-[11px] font-semibold mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Easy · Smart · Pro
            </div>
          </div>
        </button>

        {/* 2 Players Pass & Play */}
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onLaunchLocal();
          }}
          className="card-3d rounded-[26px] p-4 flex flex-col items-center text-center gap-3 cursor-pointer active:translate-y-[3px] transition-transform"
        >
          <div
            className="w-15 h-15 rounded-2xl btn-3d flex items-center justify-center text-white"
            style={{
              background: 'linear-gradient(135deg, var(--player-o), #38bdf8)',
              ['--btn-ledge' as any]: 'var(--player-o-dark)'
            }}
          >
            <Users size={29} strokeWidth={2.4} />
          </div>
          <div>
            <div className="font-display font-bold text-base leading-tight" style={{ color: 'var(--text-main)' }}>
              2 Players
            </div>
            <div className="text-[11px] font-semibold mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Same Phone
            </div>
          </div>
        </button>
      </div>

      {/* Clean Minimal Credit */}
      <div className="text-center text-[11px] font-display font-semibold tracking-wider pt-1" style={{ color: 'var(--text-muted)' }}>
        XO ARENA · MADE BY PBX
      </div>
    </div>
  );
};
