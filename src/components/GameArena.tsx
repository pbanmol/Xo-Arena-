import React, { useState, useRef, useEffect } from 'react';
import { AIDifficulty, Board, ChatMessage, GameMode, Player } from '../types/game';
import { sound } from '../services/sound';
import { haptics } from '../services/haptics';
import { PieceO, PieceX, WinningStrikeOverlay } from './GamePieces';
import { LogOut, RotateCcw, Send, Undo2 } from 'lucide-react';

interface GameArenaProps {
  mode: GameMode;
  aiDifficulty: AIDifficulty;
  onChangeAIDifficulty: (diff: AIDifficulty) => void;
  playerXName: string;
  playerOName: string;
  scoreX: number;
  scoreO: number;
  currentTurn: Player;
  mySymbol?: Player;
  board: Board;
  winningLine: number[];
  isGameOver: boolean;
  onCellClick: (index: number) => void;
  onUndo: () => void;
  onRestart: () => void;
  onExit: () => void;
  roomCode?: string;
  chatMessages?: ChatMessage[];
  onSendMessage?: (text: string) => void;
  myUid?: string;
  restartRequestedByMe?: boolean;
  isCommunityMatch?: boolean;
  opponentTypingName?: string | null;
  onTypingChange?: (isTyping: boolean) => void;
}

export const GameArena: React.FC<GameArenaProps> = React.memo(({
  mode,
  aiDifficulty,
  onChangeAIDifficulty,
  playerXName,
  playerOName,
  scoreX,
  scoreO,
  currentTurn,
  mySymbol,
  board,
  winningLine,
  isGameOver,
  onCellClick,
  onUndo,
  onRestart,
  onExit,
  roomCode,
  chatMessages = [],
  onSendMessage,
  myUid,
  restartRequestedByMe,
  isCommunityMatch = false,
  opponentTypingName = null,
  onTypingChange
}) => {
  const [chatText, setChatText] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingSentRef = useRef<boolean>(false);

  useEffect(() => {
    if (chatMessages.length > 0 || opponentTypingName) {
      chatEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [chatMessages.length, opponentTypingName]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (isTypingSentRef.current) {
        isTypingSentRef.current = false;
        onTypingChange?.(false);
      }
    };
  }, [onTypingChange]);

  const handleCellClick = (idx: number) => {
    if (isGameOver || board[idx] !== null) return;
    if (mode === 'computer' && currentTurn !== 'X') return;
    if (mode === 'online' && mySymbol && currentTurn !== mySymbol) return;
    haptics.trigger(30);
    onCellClick(idx);
  };

  const notifyTyping = (typing: boolean) => {
    if (!onTypingChange) return;
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (typing) {
      isTypingSentRef.current = true;
      onTypingChange(true);
      typingTimeoutRef.current = setTimeout(() => {
        isTypingSentRef.current = false;
        onTypingChange(false);
      }, 2400);
    } else if (isTypingSentRef.current) {
      isTypingSentRef.current = false;
      onTypingChange(false);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || !onSendMessage) return;
    notifyTyping(false);
    onSendMessage(chatText.trim());
    setChatText('');
  };

  const sendQuickEmoji = (emoji: string) => {
    sound.playClick();
    if (onSendMessage) {
      notifyTyping(false);
      onSendMessage(emoji);
    }
  };

  const isMyTurn = mode !== 'online' || !mySymbol || currentTurn === mySymbol;
  const xActive = currentTurn === 'X' && !isGameOver;
  const oActive = currentTurn === 'O' && !isGameOver;

  const turnLabel = isGameOver
    ? 'Match Over'
    : mode === 'online'
    ? isMyTurn
      ? 'Your Turn'
      : "Opponent's Turn"
    : isCommunityMatch
    ? currentTurn === 'X'
      ? 'Your Turn'
      : "Opponent's Turn"
    : mode === 'computer'
    ? currentTurn === 'X'
      ? 'Your Turn'
      : 'Bot Thinking...'
    : `${currentTurn === 'X' ? playerXName : playerOName}'s Turn`;

  return (
    <div className="flex flex-col items-center w-full max-w-sm mx-auto gap-4 animate-in fade-in duration-200">
      {/* Pro Face-Off VS Scoreboard */}
      <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
        {/* Player X Card */}
        <div
          className={`card-3d rounded-2xl p-2.5 flex items-center gap-2.5 transition-all duration-150 ${
            xActive ? 'scale-[1.03]' : 'opacity-75'
          }`}
          style={{
            borderColor: xActive ? 'var(--player-x)' : 'var(--border-subtle)'
          }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
          >
            <PieceX size="68%" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold truncate" style={{ color: 'var(--text-main)' }}>
              {playerXName}
            </div>
            <div className="font-display font-bold text-xl leading-none tabular-nums mt-0.5" style={{ color: 'var(--player-x)' }}>
              {scoreX}
            </div>
          </div>
        </div>

        {/* Center VS Badge */}
        <div className="flex flex-col items-center">
          <span
            className="font-display font-bold text-sm px-2.5 py-1 rounded-xl"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              color: 'var(--text-muted)'
            }}
          >
            VS
          </span>
          {roomCode && (
            <span className="text-[10px] font-mono font-bold mt-1" style={{ color: 'var(--accent-primary)' }}>
              #{roomCode}
            </span>
          )}
        </div>

        {/* Player O Card */}
        <div
          className={`card-3d rounded-2xl p-2.5 flex items-center gap-2.5 flex-row-reverse text-right transition-all duration-150 ${
            oActive ? 'scale-[1.03]' : 'opacity-75'
          }`}
          style={{
            borderColor: oActive ? 'var(--player-o)' : 'var(--border-subtle)'
          }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
          >
            <PieceO size="68%" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold truncate" style={{ color: 'var(--text-main)' }}>
              {playerOName}
            </div>
            <div className="font-display font-bold text-xl leading-none tabular-nums mt-0.5" style={{ color: 'var(--player-o)' }}>
              {scoreO}
            </div>
          </div>
        </div>
      </div>

      {/* Turn Indicator Banner + Optional Bot Difficulty Switcher */}
      <div className="w-full flex items-center justify-between gap-2">
        <div
          className="flex-1 h-10 rounded-2xl border-2 flex items-center justify-center gap-2 font-display font-bold text-sm tracking-wide"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: isGameOver
              ? 'var(--success)'
              : currentTurn === 'X'
              ? 'var(--player-x)'
              : 'var(--player-o)',
            color: isGameOver
              ? 'var(--success)'
              : currentTurn === 'X'
              ? 'var(--player-x)'
              : 'var(--player-o)'
          }}
        >
          {!isGameOver && (
            <span className="w-4 h-4 flex items-center justify-center">
              {currentTurn === 'X' ? <PieceX size="100%" /> : <PieceO size="100%" />}
            </span>
          )}
          <span className="truncate">{turnLabel}</span>
        </div>

        {mode === 'computer' && !isCommunityMatch && (
          <div
            className="flex rounded-2xl border-2 p-1 gap-0.5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)'
            }}
          >
            {(
              [
                { id: 'easy', label: 'Easy' },
                { id: 'classic', label: 'Smart' },
                { id: 'hard', label: 'Pro' }
              ] as { id: AIDifficulty; label: string }[]
            ).map((diff) => (
              <button
                key={diff.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  onChangeAIDifficulty(diff.id);
                }}
                className={`px-2.5 py-1 rounded-xl text-xs font-display font-bold transition-all cursor-pointer ${
                  aiDifficulty === diff.id ? 'text-white shadow-sm' : ''
                }`}
                style={
                  aiDifficulty === diff.id
                    ? { backgroundColor: 'var(--accent-primary)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                {diff.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3D Tactile 3x3 Arcade Game Board */}
      <div className="w-[min(88vw,344px)] h-[min(88vw,344px)] board-tray-3d rounded-[30px] p-3 grid grid-cols-3 grid-rows-3 gap-3 relative">
        {board.map((cell, idx) => {
          const isWinningCell = winningLine.includes(idx);
          const isClickable =
            !isGameOver &&
            cell === null &&
            (mode !== 'online' || isMyTurn) &&
            (mode !== 'computer' || currentTurn === 'X');

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleCellClick(idx)}
              disabled={!isClickable}
              aria-label={`Cell ${idx + 1}${cell ? ` ${cell}` : ''}`}
              className={`rounded-2xl tile-3d flex items-center justify-center select-none relative ${
                isClickable ? 'cursor-pointer' : 'cursor-default'
              } ${isWinningCell ? 'win-pulse' : ''}`}
              style={
                isWinningCell
                  ? {
                      backgroundColor: 'rgba(16, 185, 129, 0.22)',
                      borderColor: '#10b981'
                    }
                  : undefined
              }
            >
              {cell === 'X' && <PieceX size="66%" animate />}
              {cell === 'O' && <PieceO size="66%" animate />}
            </button>
          );
        })}

        {/* Animated Victory Strike-Through Line */}
        {winningLine.length === 3 && <WinningStrikeOverlay winningLine={winningLine} />}
      </div>

      {/* Chunky 3D Action Controls */}
      <div className="w-full flex items-center gap-2.5 pt-1">
        {mode !== 'online' && !isCommunityMatch && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onUndo();
            }}
            className="flex-1 h-12 rounded-2xl btn-3d-surface text-xs font-display font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ color: 'var(--text-main)' }}
          >
            <Undo2 size={17} strokeWidth={2.5} />
            <span>Undo</span>
          </button>
        )}

        <button
          type="button"
          disabled={Boolean(restartRequestedByMe)}
          onClick={() => {
            sound.playClick();
            onRestart();
          }}
          className="flex-1 h-12 rounded-2xl btn-3d text-white text-sm font-display font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-65 disabled:cursor-default"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <RotateCcw size={17} strokeWidth={2.5} />
          <span>{restartRequestedByMe ? 'Waiting...' : 'New Round'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onExit();
          }}
          className="h-12 px-4 rounded-2xl btn-3d-surface text-xs font-display font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          style={{ color: 'var(--danger)' }}
        >
          <LogOut size={16} strokeWidth={2.5} />
          <span>Exit</span>
        </button>
      </div>

      {/* Online & Challenge Match Chat & Quick Reactions */}
      {(mode === 'online' || isCommunityMatch) && (
        <div className="w-full card-3d rounded-3xl flex flex-col overflow-hidden">
          {/* Quick Emoji Reaction Bar */}
          <div
            className="flex items-center justify-around px-2 py-1.5 border-b-2"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface-elevated)'
            }}
          >
            {['🔥', '👏', '😮', '🤝', '😂', '💀', '👑'].map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => sendQuickEmoji(emoji)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-lg hover:scale-115 active:scale-90 transition-transform cursor-pointer"
                title={`Send ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* Messages Stream */}
          <div className="h-36 p-3 overflow-y-auto flex flex-col gap-1.5 text-xs">
            {chatMessages.length === 0 && !opponentTypingName ? (
              <div className="text-center my-auto text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Say hi or tap a reaction!
              </div>
            ) : (
              <>
                {chatMessages.map((msg, i) => {
                  const isMine = msg.senderUid === myUid;
                  return (
                    <div
                      key={msg.id || i}
                      className={`flex flex-col max-w-[82%] rounded-2xl px-3 py-1.5 break-words ${
                        isMine
                          ? 'self-end text-white rounded-br-sm'
                          : 'self-start border rounded-bl-sm'
                      }`}
                      style={
                        isMine
                          ? { backgroundColor: 'var(--accent-primary)' }
                          : {
                              backgroundColor: 'var(--bg-surface-elevated)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-main)'
                            }
                      }
                    >
                      {!isMine && (
                        <span className="text-[10px] font-bold opacity-70">{msg.senderName}</span>
                      )}
                      <span className="text-xs font-medium leading-snug">{msg.text}</span>
                    </div>
                  );
                })}

                {/* WhatsApp-Style Live Typing Indicator Bubble */}
                {opponentTypingName && (
                  <div
                    className="self-start flex items-center gap-2 rounded-2xl rounded-bl-sm border px-3 py-2 animate-in fade-in duration-150"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)'
                    }}
                    aria-live="polite"
                  >
                    <span className="text-[11px] font-bold">{opponentTypingName}</span>
                    <span className="flex items-center gap-1 pt-0.5" aria-label="typing">
                      <span
                        className="w-1.5 h-1.5 rounded-full typing-dot"
                        style={{ backgroundColor: 'var(--accent-primary)', animationDelay: '0ms' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full typing-dot"
                        style={{ backgroundColor: 'var(--accent-primary)', animationDelay: '180ms' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full typing-dot"
                        style={{ backgroundColor: 'var(--accent-primary)', animationDelay: '360ms' }}
                      />
                    </span>
                  </div>
                )}
              </>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Keyboard-Safe Chat Input */}
          <form
            onSubmit={handleSendChat}
            className="flex items-center gap-1.5 p-2 border-t-2 scroll-mb-6"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface-elevated)'
            }}
          >
            <input
              type="text"
              value={chatText}
              onChange={(e) => {
                const val = e.target.value;
                setChatText(val);
                notifyTyping(val.trim().length > 0);
              }}
              onBlur={() => notifyTyping(false)}
              onFocus={(e) => {
                const target = e.currentTarget;
                setTimeout(() => {
                  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 200);
              }}
              placeholder="Message..."
              maxLength={150}
              className="flex-1 h-10 px-3 rounded-xl border text-base outline-none scroll-mt-24 scroll-mb-8"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
            />
            <button
              type="submit"
              aria-label="Send message"
              className="w-11 h-10 rounded-xl text-white flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Send size={17} strokeWidth={2.5} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
});

GameArena.displayName = 'GameArena';
