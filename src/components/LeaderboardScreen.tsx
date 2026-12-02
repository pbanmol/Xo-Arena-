import React from 'react';
import { UserProfile } from '../types/game';
import { sound } from '../services/sound';
import { Crown, Trophy } from 'lucide-react';

interface LeaderboardScreenProps {
  players: UserProfile[];
  currentUid?: string;
  isGuest?: boolean;
  onOpenAuth?: () => void;
}

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({
  players,
  currentUid,
  isGuest,
  onOpenAuth
}) => {
  const top20 = players.slice(0, 20);
  const top3 = top20.slice(0, 3);
  const rest = top20.slice(3);

  // Podium display order: #2 (left), #1 (center tall), #3 (right)
  const podiumOrder = [
    { player: top3[1], rank: 2, height: 'h-20', bg: 'linear-gradient(180deg, #cbd5e1, #94a3b8)', ledge: '#64748b', ring: '#94a3b8' },
    { player: top3[0], rank: 1, height: 'h-26', bg: 'linear-gradient(180deg, #fbbf24, #d97706)', ledge: '#b45309', ring: '#f59e0b' },
    { player: top3[2], rank: 3, height: 'h-16', bg: 'linear-gradient(180deg, #fdba74, #c2410c)', ledge: '#9a3412', ring: '#ea580c' }
  ];

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-200">
      {/* Compact Guest Sign-In Strip */}
      {isGuest && (
        <div
          className="card-3d rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--accent-primary)' }}
        >
          <div className="min-w-0">
            <div className="font-display font-bold text-sm truncate" style={{ color: 'var(--text-main)' }}>
              Join the Ranks
            </div>
            <div className="text-[11px] font-semibold truncate" style={{ color: 'var(--text-muted)' }}>
              Sign in to earn your global rank
            </div>
          </div>
          {onOpenAuth && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onOpenAuth();
              }}
              className="px-4 h-9 rounded-xl btn-3d text-white font-display font-bold text-xs flex-shrink-0 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Sign In
            </button>
          )}
        </div>
      )}

      {/* 3D Champions Podium Stage (Top 3) */}
      {top3.length >= 3 && (
        <div className="card-3d rounded-[28px] px-4 pt-5 pb-4 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Trophy size={20} strokeWidth={2.5} style={{ color: '#f59e0b' }} />
              <h3 className="font-display font-bold text-lg" style={{ color: 'var(--text-main)' }}>
                Top 20 Arena
              </h3>
            </div>
            <span className="text-xs font-mono font-bold" style={{ color: 'var(--text-muted)' }}>
              Global
            </span>
          </div>

          <div className="grid grid-cols-3 items-end gap-2.5 pt-2">
            {podiumOrder.map(({ player, rank, height, bg, ledge, ring }) => {
              if (!player) return null;
              const isFirst = rank === 1;
              return (
                <div key={player.uid || rank} className="flex flex-col items-center">
                  {/* Crown for #1 */}
                  {isFirst && (
                    <Crown size={22} strokeWidth={2.4} className="text-amber-500 mb-1" />
                  )}

                  {/* Avatar */}
                  <div
                    className={`${isFirst ? 'w-15 h-15' : 'w-12 h-12'} rounded-2xl p-[2.5px] mb-1.5 shadow-md`}
                    style={{ backgroundColor: ring }}
                  >
                    <div
                      className="w-full h-full rounded-[13px] flex items-center justify-center overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
                    >
                      {player.avatarUrl ? (
                        <img src={player.avatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className={isFirst ? 'text-3xl' : 'text-2xl'}>
                          {player.avatarEmoji || '👑'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Name */}
                  <div
                    className="font-display font-bold text-xs truncate max-w-[92px] text-center"
                    style={{ color: 'var(--text-main)' }}
                  >
                    {player.displayName}
                  </div>
                  <div
                    className="text-[10px] font-mono font-bold tabular-nums mb-2"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    LVL {player.level || 1}
                  </div>

                  {/* 3D Podium Pedestal */}
                  <div
                    className={`w-full ${height} rounded-t-2xl flex flex-col items-center justify-center text-white shadow-inner`}
                    style={{
                      background: bg,
                      boxShadow: `inset 0 2px 0 rgba(255,255,255,0.4), 0 4px 0 ${ledge}`
                    }}
                  >
                    <span className="font-display font-bold text-2xl leading-none">#{rank}</span>
                    <span className="text-[10px] font-mono font-bold opacity-90 mt-1 tabular-nums">
                      {player.wins || 0}W
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Ranks #4 to #20 List */}
      <div className="card-3d rounded-[26px] p-4 flex flex-col gap-2">
        {top20.length === 0 ? (
          <div className="text-center py-10 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            Loading rankings...
          </div>
        ) : (
          (top3.length >= 3 ? rest : top20).map((player, idx) => {
            const rankNumber = top3.length >= 3 ? idx + 4 : idx + 1;
            const isMe = player.uid === currentUid;

            return (
              <div
                key={player.uid || rankNumber}
                className="flex items-center justify-between p-2.5 rounded-2xl border-2 transition-all"
                style={{
                  backgroundColor: isMe ? 'var(--bg-surface-elevated)' : 'var(--bg-card)',
                  borderColor: isMe ? 'var(--accent-primary)' : 'var(--border-subtle)'
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="font-mono font-extrabold text-sm w-7 text-center tabular-nums flex-shrink-0"
                    style={{ color: isMe ? 'var(--accent-primary)' : 'var(--text-muted)' }}
                  >
                    {rankNumber}
                  </span>

                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0 border"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)'
                    }}
                  >
                    {player.avatarUrl ? (
                      <img src={player.avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xl">{player.avatarEmoji || '🤖'}</span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate flex items-center gap-1.5" style={{ color: 'var(--text-main)' }}>
                      <span>{player.displayName}</span>
                      {isMe && (
                        <span
                          className="text-[10px] font-display font-bold"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          (You)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      #{player.numericUid || 1} · {player.wins || 0}W / {player.matches || 0}M
                    </div>
                  </div>
                </div>

                <span
                  className="font-display font-bold text-xs px-2.5 py-1 rounded-xl flex-shrink-0 tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    color: 'var(--accent-primary)'
                  }}
                >
                  LVL {player.level || 1}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
