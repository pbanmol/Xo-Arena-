import React, { useState, useMemo } from 'react';
import { OnlinePlayer, UserProfile } from '../types/game';
import { sound } from '../services/sound';
import { searchUserByNumericUidOrName } from '../services/firebase';
import { searchCommunityPlayer } from '../services/communityPlayers';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Swords,
  Users,
  X,
  Zap
} from 'lucide-react';

interface OnlineLobbyProps {
  profile: UserProfile;
  onlinePlayers: OnlinePlayer[];
  isMatchmaking: boolean;
  matchmakingTime: number;
  onStartMatchmaking: () => void;
  onCancelMatchmaking: () => void;
  onCreatePrivateRoom: () => void;
  onJoinPrivateRoom: (code: string) => void;
  onSendChallenge: (targetUid: string, targetName: string) => void;
  outgoingChallenge?: { id: string; targetUid: string; targetName: string } | null;
  onCancelOutgoingChallenge?: () => void;
  createdRoomCode: string | null;
  onCancelRoom: () => void;
  onRefreshPlayers: () => void;
  myUid?: string;
  isGuest?: boolean;
  onOpenAuth?: () => void;
}

export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  profile,
  onlinePlayers,
  isMatchmaking,
  matchmakingTime,
  onStartMatchmaking,
  onCancelMatchmaking,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onSendChallenge,
  outgoingChallenge,
  onCancelOutgoingChallenge,
  createdRoomCode,
  onCancelRoom,
  onRefreshPlayers,
  myUid,
  isGuest,
  onOpenAuth
}) => {
  const [subTab, setSubTab] = useState<'play' | 'players'>('play');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMyUid, setCopiedMyUid] = useState(false);
  const [searchedUser, setSearchedUser] = useState<UserProfile | null>(null);
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const [dbSearchError, setDbSearchError] = useState('');

  const filteredPlayers = useMemo(() => {
    const others = onlinePlayers.filter((p) => p.uid !== myUid);
    if (!searchQuery.trim()) return others;
    const q = searchQuery.toLowerCase().trim();
    return others.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        String(p.numericUid || '').includes(q)
    );
  }, [onlinePlayers, myUid, searchQuery]);

  if (isGuest) {
    return (
      <div className="flex flex-col gap-4 animate-in fade-in duration-200">
        {/* Clean Friendly Unlock Card */}
        <div className="card-3d rounded-[28px] p-6 flex flex-col items-center text-center">
          <div
            className="w-16 h-16 rounded-2xl btn-3d flex items-center justify-center text-white mb-3"
            style={{
              background: 'linear-gradient(135deg, #f59e0b, #ea580c)',
              ['--btn-ledge' as any]: '#b45309'
            }}
          >
            <Lock size={28} strokeWidth={2.5} />
          </div>

          <h3 className="font-display font-bold text-2xl" style={{ color: 'var(--text-main)' }}>
            Online Battle
          </h3>
          <p className="text-xs font-semibold mt-1 mb-5 max-w-xs" style={{ color: 'var(--text-muted)' }}>
            Sign in to get your UID and battle players live!
          </p>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenAuth?.();
            }}
            className="w-full max-w-xs h-12 rounded-2xl btn-3d text-white font-display font-bold text-base cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            Sign In / Register
          </button>
        </div>

        {/* Active Players Preview */}
        {filteredPlayers.length > 0 && (
          <div className="card-3d rounded-[26px] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-base" style={{ color: 'var(--text-main)' }}>
                Players Online
              </span>
              <span className="text-xs font-mono font-bold text-emerald-500 tabular-nums">
                {filteredPlayers.length} Live
              </span>
            </div>

            <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-0.5">
              {filteredPlayers.map((player) => (
                <div
                  key={player.uid}
                  className="flex items-center justify-between p-2.5 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)'
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0 border"
                      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                    >
                      {player.avatarUrl ? (
                        <img src={player.avatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xl">{player.avatarEmoji || '🤖'}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate" style={{ color: 'var(--text-main)' }}>
                        {player.displayName}
                      </div>
                      <div className="text-[11px] font-mono font-semibold" style={{ color: 'var(--text-muted)' }}>
                        LVL {player.level || 1} · #{player.numericUid || 1}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onOpenAuth?.();
                    }}
                    className="px-3.5 h-9 rounded-xl btn-3d text-xs font-display font-bold text-white cursor-pointer flex-shrink-0"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    Sign In
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const copyTextSafe = async (text: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return;
      }
    } catch {
      // Fall through
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    } catch {
      // ignore
    }
  };

  const handleCopyCode = () => {
    if (createdRoomCode) {
      copyTextSafe(createdRoomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleCopyMyUid = () => {
    copyTextSafe(String(profile.numericUid || 1));
    setCopiedMyUid(true);
    setTimeout(() => setCopiedMyUid(false), 2000);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    onJoinPrivateRoom(joinCodeInput.trim());
  };

  const handleGlobalDbSearch = async () => {
    if (!searchQuery.trim()) return;
    setDbSearchError('');
    setIsSearchingDb(true);
    setSearchedUser(null);
    try {
      let found = await searchUserByNumericUidOrName(searchQuery.trim());
      if (!found) {
        found = searchCommunityPlayer(searchQuery.trim());
      }
      if (found) {
        setSearchedUser(found);
      } else {
        setDbSearchError(`No player found for "${searchQuery.trim()}".`);
      }
    } catch {
      const fallbackFound = searchCommunityPlayer(searchQuery.trim());
      if (fallbackFound) {
        setSearchedUser(fallbackFound);
      } else {
        setDbSearchError('Search failed. Try again.');
      }
    } finally {
      setIsSearchingDb(false);
    }
  };

  const totalOnlineCount = onlinePlayers.filter((p) => p.uid !== myUid).length;

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-200">
      {/* Clean 2-Tab Game Switcher (Prevents Cluttered Long Scroll!) */}
      <div
        className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border-2"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-subtle)'
        }}
      >
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setSubTab('play');
          }}
          className={`h-11 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
            subTab === 'play' ? 'btn-3d text-white' : ''
          }`}
          style={
            subTab === 'play'
              ? { backgroundColor: 'var(--accent-primary)' }
              : { color: 'var(--text-muted)' }
          }
        >
          <Zap size={17} strokeWidth={2.5} />
          <span>Quick Play</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setSubTab('players');
          }}
          className={`h-11 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
            subTab === 'players' ? 'btn-3d text-white' : ''
          }`}
          style={
            subTab === 'players'
              ? { backgroundColor: 'var(--accent-primary)' }
              : { color: 'var(--text-muted)' }
          }
        >
          <Users size={17} strokeWidth={2.5} />
          <span>Players ({totalOnlineCount})</span>
        </button>
      </div>

      {/* Active Outgoing Challenge Banner */}
      {outgoingChallenge && (
        <div
          className="card-3d rounded-2xl p-3.5 flex items-center justify-between gap-3 animate-in fade-in"
          style={{ borderColor: 'var(--accent-primary)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white flex-shrink-0"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Swords size={18} strokeWidth={2.5} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold truncate" style={{ color: 'var(--text-main)' }}>
                Challenging {outgoingChallenge.targetName}
              </div>
              <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                Waiting for response...
              </div>
            </div>
          </div>
          {onCancelOutgoingChallenge && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onCancelOutgoingChallenge();
              }}
              className="px-3 h-9 rounded-xl border-2 text-xs font-display font-bold cursor-pointer flex-shrink-0"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {subTab === 'play' ? (
        <>
          {/* Quick Match Hero Card */}
          <div className="card-3d rounded-[28px] p-5 flex flex-col items-center text-center">
            <div
              className="w-14 h-14 rounded-2xl btn-3d flex items-center justify-center text-white mb-3"
              style={{
                background: 'linear-gradient(135deg, var(--player-x), var(--player-o))',
                ['--btn-ledge' as any]: 'var(--accent-primary-dark)'
              }}
            >
              <Zap size={28} strokeWidth={2.5} />
            </div>
            <h3 className="font-display font-bold text-2xl" style={{ color: 'var(--text-main)' }}>
              Quick Match
            </h3>
            <p className="text-xs font-semibold mt-0.5 mb-5" style={{ color: 'var(--text-muted)' }}>
              Instant 1v1 live battle
            </p>

            {isMatchmaking ? (
              <div className="flex flex-col items-center gap-3 w-full py-1">
                <div className="relative flex items-center justify-center w-14 h-14">
                  <span
                    className="absolute w-12 h-12 rounded-full border-2 radar-ping"
                    style={{ borderColor: 'var(--accent-primary)' }}
                  />
                  <Swords size={26} strokeWidth={2.5} style={{ color: 'var(--accent-primary)' }} />
                </div>
                <div className="text-xs font-bold font-mono tabular-nums" style={{ color: 'var(--accent-primary)' }}>
                  Finding opponent... {matchmakingTime}s
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onCancelMatchmaking();
                  }}
                  className="px-5 h-10 rounded-xl border-2 text-xs font-display font-bold cursor-pointer"
                  style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sound.playMatchmakingStart();
                  onStartMatchmaking();
                }}
                className="w-full h-13 rounded-2xl btn-3d text-white font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))'
                }}
              >
                <Zap size={20} strokeWidth={2.6} />
                <span>Find Match Now</span>
              </button>
            )}
          </div>

          {/* Private Room Card */}
          <div className="card-3d rounded-[26px] p-4.5 flex flex-col gap-3.5">
            <div className="flex items-center gap-2">
              <KeyRound size={19} strokeWidth={2.5} style={{ color: 'var(--accent-primary)' }} />
              <h4 className="font-display font-bold text-base" style={{ color: 'var(--text-main)' }}>
                Play with Friend
              </h4>
            </div>

            {createdRoomCode ? (
              <div
                className="rounded-2xl border-2 p-4 flex flex-col items-center gap-2.5 text-center"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-subtle)'
                }}
              >
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Share Room Code
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className="font-mono font-extrabold text-3xl tracking-widest"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {createdRoomCode}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="h-9 px-3 rounded-xl btn-3d-surface text-xs font-bold flex items-center gap-1 cursor-pointer"
                    style={{ color: 'var(--text-main)' }}
                  >
                    {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <span className="text-xs font-semibold text-amber-500">
                  Waiting for friend to join...
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onCancelRoom();
                  }}
                  className="text-xs font-bold cursor-pointer mt-1"
                  style={{ color: 'var(--danger)' }}
                >
                  Cancel Room
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onCreatePrivateRoom();
                  }}
                  className="w-full h-11 rounded-2xl btn-3d-surface text-sm font-display font-bold flex items-center justify-center gap-2 cursor-pointer"
                  style={{ color: 'var(--text-main)' }}
                >
                  <Plus size={18} strokeWidth={2.5} />
                  <span>Create Room</span>
                </button>

                <form onSubmit={handleJoinRoom} className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Enter Room Code"
                    maxLength={8}
                    className="flex-1 h-11 px-3.5 rounded-2xl border-2 text-base font-mono font-bold uppercase tracking-wider outline-none scroll-mt-24 scroll-mb-8"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)'
                    }}
                  />
                  <button
                    type="submit"
                    disabled={!joinCodeInput.trim()}
                    className="px-5 h-11 rounded-2xl btn-3d text-sm font-display font-bold text-white disabled:opacity-50 cursor-pointer"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    Join
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Sleek 1-Line Your UID Copy Strip */}
          <div className="card-3d rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-semibold block" style={{ color: 'var(--text-muted)' }}>
                Your XO Arena UID
              </span>
              <span className="font-mono font-bold text-base" style={{ color: 'var(--accent-primary)' }}>
                #{profile.numericUid || 1}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyMyUid}
              className="h-9 px-3.5 rounded-xl btn-3d-surface text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer"
              style={{ color: 'var(--text-main)' }}
            >
              {copiedMyUid ? <Check size={14} strokeWidth={2.5} /> : <Copy size={14} strokeWidth={2.5} />}
              <span>{copiedMyUid ? 'Copied' : 'Copy UID'}</span>
            </button>
          </div>
        </>
      ) : (
        /* Live Active Players & Direct Challenge Tab */
        <div className="card-3d rounded-[26px] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-base" style={{ color: 'var(--text-main)' }}>
              Active Players ({totalOnlineCount})
            </span>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onRefreshPlayers();
              }}
              aria-label="Refresh players"
              className="w-9 h-9 rounded-xl btn-3d-surface flex items-center justify-center cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              <RefreshCw size={16} strokeWidth={2.5} />
            </button>
          </div>

          {/* Search Input */}
          <div className="relative flex items-center">
            <Search
              size={16}
              strokeWidth={2.5}
              className="absolute left-3.5 pointer-events-none"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchedUser(null);
                setDbSearchError('');
              }}
              placeholder="Search Name or UID..."
              className="w-full h-11 pl-10 pr-9 rounded-2xl border-2 text-base outline-none scroll-mt-24 scroll-mb-8"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchedUser(null);
                  setDbSearchError('');
                }}
                aria-label="Clear search"
                className="absolute right-3 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X size={16} strokeWidth={2.5} />
              </button>
            )}
          </div>

          {/* Global Search Result */}
          {searchedUser && (
            <div
              className="p-3 rounded-2xl border-2 flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--accent-primary)'
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0 border"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                >
                  {searchedUser.avatarUrl ? (
                    <img src={searchedUser.avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xl">{searchedUser.avatarEmoji || '🤖'}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--text-main)' }}>
                    {searchedUser.displayName}
                  </div>
                  <div className="text-[11px] font-mono font-semibold" style={{ color: 'var(--text-muted)' }}>
                    LVL {searchedUser.level || 1} · #{searchedUser.numericUid || 1}
                  </div>
                </div>
              </div>

              {searchedUser.uid === myUid ? (
                <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                  You
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onSendChallenge(searchedUser.uid, searchedUser.displayName);
                  }}
                  className="px-3.5 h-9 rounded-xl btn-3d text-xs font-display font-bold text-white cursor-pointer flex-shrink-0"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  Play
                </button>
              )}
            </div>
          )}

          {dbSearchError && (
            <div className="text-xs font-semibold text-rose-500 px-2">{dbSearchError}</div>
          )}

          {/* Players List */}
          <div className="flex flex-col gap-2 max-h-[52vh] overflow-y-auto pr-0.5">
            {filteredPlayers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-center gap-2.5">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  No match in online list.
                </span>
                {searchQuery.trim().length >= 1 && !searchedUser && (
                  <button
                    type="button"
                    onClick={handleGlobalDbSearch}
                    disabled={isSearchingDb}
                    className="px-4 h-10 rounded-xl btn-3d-surface text-xs font-display font-bold cursor-pointer"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {isSearchingDb ? 'Searching...' : `Find "${searchQuery.trim()}"`}
                  </button>
                )}
              </div>
            ) : (
              filteredPlayers.map((player) => (
                <div
                  key={player.uid}
                  className="flex items-center justify-between p-2.5 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)'
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0 border"
                      style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                    >
                      {player.avatarUrl ? (
                        <img src={player.avatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xl">{player.avatarEmoji || '🤖'}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate" style={{ color: 'var(--text-main)' }}>
                        {player.displayName}
                      </div>
                      <div className="text-[11px] font-mono font-semibold" style={{ color: 'var(--text-muted)' }}>
                        LVL {player.level || 1} · #{player.numericUid || 1}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onSendChallenge(player.uid, player.displayName);
                    }}
                    className="px-4 h-9 rounded-xl btn-3d text-xs font-display font-bold text-white cursor-pointer flex-shrink-0 flex items-center gap-1"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    <Swords size={13} strokeWidth={2.5} />
                    <span>Play</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
