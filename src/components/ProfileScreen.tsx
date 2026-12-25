import React, { useState, useEffect } from 'react';
import { MatchRecord, UserProfile } from '../types/game';
import { ACHIEVEMENTS, calculateLevelInfo } from '../services/storage';
import { getPremiumRemainingDays, isPremiumActiveNow } from '../services/firebase';
import { sound } from '../services/sound';
import { Award, Camera, Check, CheckCircle2, Crown, Flame, History, Lock, LogIn, Trash2, Trophy } from 'lucide-react';

interface ProfileScreenProps {
  profile: UserProfile;
  unlockedAchievements: string[];
  history?: MatchRecord[];
  onClearHistory?: () => void;
  onSaveProfile: (displayName: string, avatarUrl: string | null, avatarEmoji: string) => void;
  onOpenAuth: () => void;
  isLoggedIn: boolean;
  email?: string | null;
  upgradeStatus?: 'pending' | 'approved' | 'rejected' | null;
  onOpenUpgrade?: () => void;
}

const EMOJI_AVATAR_LIST = [
  '🤖', '🥷', '👑', '⚡', '🐉', '🎯', '👾', '🦁',
  '🔥', '💀', '🐺', '🚀', '💎', '⚔️', '🏆', '🐯',
  '🦅', '🥋', '🎩', '🕶️', '🦊', '🐻', '🐼', '🦄'
];

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  unlockedAchievements,
  history = [],
  onClearHistory,
  onSaveProfile,
  onOpenAuth,
  isLoggedIn,
  email,
  upgradeStatus,
  onOpenUpgrade
}) => {
  const [subTab, setSubTab] = useState<'customize' | 'badges' | 'history'>('customize');
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatarUrl);
  const [avatarEmoji, setAvatarEmoji] = useState<string>(profile.avatarEmoji || '🤖');
  const [uploadError, setUploadError] = useState<string>('');

  useEffect(() => {
    setDisplayName(profile.displayName || '');
    setAvatarUrl(profile.avatarUrl);
    setAvatarEmoji(profile.avatarEmoji || '🤖');
  }, [profile.uid, profile.displayName, profile.avatarUrl, profile.avatarEmoji]);

  const levelInfo = calculateLevelInfo(profile.xp);
  const winRate = profile.matches > 0 ? Math.round((profile.wins / profile.matches) * 100) : 0;
  const isPremiumActive = isPremiumActiveNow(Boolean(profile.isPremium || profile.adFree), profile.premiumExpiry);
  const remainingDays = isPremiumActive ? getPremiumRemainingDays(profile.premiumExpiry) : 0;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    if (!file.type.startsWith('image/')) {
      setUploadError('Please pick an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        let width = img.width;
        let height = img.height;
        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setAvatarUrl(canvas.toDataURL('image/jpeg', 0.82));
        } else {
          setAvatarUrl(dataUrl);
        }
      };
      img.onerror = () => setUploadError('Could not load photo.');
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSelectEmoji = (emoji: string) => {
    sound.playClick();
    setAvatarEmoji(emoji);
    setAvatarUrl(null);
  };

  const handleSave = () => {
    sound.playClick();
    onSaveProfile(displayName.trim() || 'Player', avatarUrl, avatarEmoji);
  };

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-200">
      {/* Hero Profile Summary Card + 4 Stats (Where Stats Belong!) */}
      <div className="card-3d rounded-[28px] p-4.5 flex flex-col gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-16 h-16 rounded-2xl p-[2.5px] flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, var(--player-x), var(--player-o))' }}
          >
            <div
              className="w-full h-full rounded-[13px] flex items-center justify-center overflow-hidden"
              style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-4xl">{avatarEmoji}</span>
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-xl truncate" style={{ color: 'var(--text-main)' }}>
                {profile.displayName || 'Player'}
              </h2>
              <span
                className="font-display font-bold text-xs px-2.5 py-0.5 rounded-xl text-white flex-shrink-0"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                LVL {levelInfo.level}
              </span>
            </div>

            <div className="text-xs font-mono font-semibold mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
              {profile.isGuest || !profile.numericUid ? 'Guest · Offline' : `UID #${profile.numericUid}`}
              {isLoggedIn && email ? ` · ${email}` : ''}
            </div>

            <div className="mt-2 flex items-center gap-2">
              <div
                className="flex-1 h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(6, levelInfo.progress)}%`,
                    background: 'linear-gradient(90deg, var(--player-x), var(--player-o))'
                  }}
                />
              </div>
              <span className="text-[10px] font-mono font-bold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {levelInfo.xpInCurrentLevel}/{levelInfo.xpNeededForNext} XP
              </span>
            </div>
          </div>
        </div>

        {/* 4 Clean Tactile Stat Boxes */}
        <div className="grid grid-cols-4 gap-2">
          <div
            className="rounded-2xl py-2.5 px-1.5 text-center border"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="font-display font-bold text-lg leading-none tabular-nums" style={{ color: 'var(--accent-primary)' }}>
              {profile.matches}
            </div>
            <div className="text-[10px] font-semibold mt-1" style={{ color: 'var(--text-muted)' }}>
              Played
            </div>
          </div>

          <div
            className="rounded-2xl py-2.5 px-1.5 text-center border"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="font-display font-bold text-lg leading-none tabular-nums text-emerald-500">
              {profile.wins}
            </div>
            <div className="text-[10px] font-semibold mt-1" style={{ color: 'var(--text-muted)' }}>
              Wins
            </div>
          </div>

          <div
            className="rounded-2xl py-2.5 px-1.5 text-center border"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="font-display font-bold text-lg leading-none tabular-nums text-sky-500">
              {winRate}%
            </div>
            <div className="text-[10px] font-semibold mt-1" style={{ color: 'var(--text-muted)' }}>
              Win %
            </div>
          </div>

          <div
            className="rounded-2xl py-2.5 px-1.5 text-center border"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="font-display font-bold text-lg leading-none tabular-nums text-amber-500 flex items-center justify-center gap-0.5">
              <span>{Math.max(profile.bestStreak || 0, profile.streak || 0)}</span>
              <Flame size={14} strokeWidth={2.5} />
            </div>
            <div className="text-[10px] font-semibold mt-1" style={{ color: 'var(--text-muted)' }}>
              Streak
            </div>
          </div>
        </div>

        {!isLoggedIn && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenAuth();
            }}
            className="w-full h-11 rounded-2xl btn-3d text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <LogIn size={17} strokeWidth={2.5} />
            <span>Sign In to Save Progress</span>
          </button>
        )}

        {onOpenUpgrade && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenUpgrade();
            }}
            className="w-full h-11 rounded-2xl btn-3d text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            style={{
              background: isPremiumActive
                ? 'linear-gradient(135deg, #22c55e, #16a34a)'
                : 'linear-gradient(135deg, #f59e0b, #ea580c)',
              ['--btn-ledge' as any]: isPremiumActive ? '#15803d' : '#b45309'
            }}
          >
            {isPremiumActive ? <CheckCircle2 size={17} strokeWidth={2.5} /> : <Crown size={17} strokeWidth={2.5} />}
            <span>
              {isPremiumActive
                ? `Ad-Free Active · ${remainingDays}d left`
                : upgradeStatus === 'pending'
                ? 'Upgrade Verification Pending'
                : 'Upgrade Ad-Free (30 Days)'}
            </span>
          </button>
        )}
      </div>

      {/* Clean 3-Tab Profile Switcher: Edit | Badges | History */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border-2"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-subtle)'
        }}
      >
        {(
          [
            { id: 'customize', label: 'Avatar', Icon: Camera },
            { id: 'badges', label: `Badges (${unlockedAchievements.length})`, Icon: Award },
            { id: 'history', label: 'History', Icon: History }
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              sound.playClick();
              setSubTab(id);
            }}
            className={`h-10 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              subTab === id ? 'btn-3d text-white' : ''
            }`}
            style={
              subTab === id
                ? { backgroundColor: 'var(--accent-primary)' }
                : { color: 'var(--text-muted)' }
            }
          >
            <Icon size={14} strokeWidth={2.5} />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Avatar & Display Name */}
      {subTab === 'customize' && (
        <div className="card-3d rounded-[26px] p-4.5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-base" style={{ color: 'var(--text-main)' }}>
              Pick Your Look
            </span>
            <label
              className="h-9 px-3 rounded-xl btn-3d-surface text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Camera size={15} strokeWidth={2.5} />
              <span>Photo</span>
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          {uploadError && <div className="text-xs font-semibold text-rose-500">{uploadError}</div>}

          <div
            className="grid grid-cols-6 gap-2 p-2.5 rounded-2xl border"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)'
            }}
          >
            {EMOJI_AVATAR_LIST.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleSelectEmoji(emoji)}
                className={`h-11 rounded-xl flex items-center justify-center text-2xl transition-transform active:scale-90 cursor-pointer ${
                  !avatarUrl && avatarEmoji === emoji
                    ? 'border-2 shadow-sm scale-105'
                    : 'border border-transparent'
                }`}
                style={
                  !avatarUrl && avatarEmoji === emoji
                    ? { borderColor: 'var(--accent-primary)', backgroundColor: 'var(--bg-card)' }
                    : undefined
                }
              >
                {emoji}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <label className="font-display font-bold text-xs" style={{ color: 'var(--text-muted)' }}>
              Player Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              maxLength={22}
              className="w-full h-12 px-4 rounded-2xl border-2 text-base font-bold outline-none scroll-mt-24 scroll-mb-8"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
            />
            <button
              type="button"
              onClick={handleSave}
              className="w-full h-12 mt-1 rounded-2xl btn-3d text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Check size={18} strokeWidth={2.8} />
              <span>Save Profile</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: Achievements / Badges */}
      {subTab === 'badges' && (
        <div className="card-3d rounded-[26px] p-4 flex flex-col gap-2.5">
          {ACHIEVEMENTS.map((ach) => {
            const isUnlocked = unlockedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`flex items-center justify-between p-3 rounded-2xl border ${
                  isUnlocked ? 'opacity-100' : 'opacity-55'
                }`}
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: isUnlocked ? 'var(--accent-primary)' : 'var(--border-subtle)'
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                    style={{ backgroundColor: 'var(--bg-card)' }}
                  >
                    {ach.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm truncate" style={{ color: 'var(--text-main)' }}>
                      {ach.name}
                    </div>
                    <div className="text-[11px] font-medium truncate" style={{ color: 'var(--text-muted)' }}>
                      {ach.desc}
                    </div>
                  </div>
                </div>
                <span className="flex-shrink-0" style={{ color: isUnlocked ? 'var(--success)' : 'var(--text-muted)' }}>
                  {isUnlocked ? <Trophy size={18} strokeWidth={2.5} /> : <Lock size={16} strokeWidth={2.4} />}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: Match History */}
      {subTab === 'history' && (
        <div className="card-3d rounded-[26px] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-base" style={{ color: 'var(--text-main)' }}>
              Recent Games
            </span>
            {history.length > 0 && onClearHistory && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onClearHistory();
                }}
                className="h-8 px-3 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}
              >
                <Trash2 size={13} strokeWidth={2.5} />
                <span>Clear</span>
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="text-center py-8 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              Play a match to see your history here!
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {history.map((record) => (
                <div
                  key={record.id}
                  className="flex items-center justify-between p-3 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)'
                  }}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate" style={{ color: 'var(--text-main)' }}>
                      vs {record.opponent}
                    </div>
                    <div className="text-[10px] font-medium mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                      {record.mode} · {record.moves} moves
                    </div>
                  </div>
                  <span
                    className={`font-display font-bold text-xs px-2.5 py-1 rounded-xl flex-shrink-0 ${
                      record.result === 'Win'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : record.result === 'Loss'
                        ? 'bg-rose-500/15 text-rose-500'
                        : 'bg-amber-500/15 text-amber-500'
                    }`}
                  >
                    {record.result}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
