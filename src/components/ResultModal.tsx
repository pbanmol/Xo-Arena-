import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { sound } from '../services/sound';
import { RotateCcw, Sparkles, X } from 'lucide-react';

interface ResultModalProps {
  isOpen: boolean;
  outcome: 'win' | 'loss' | 'draw' | null;
  winnerName?: string;
  earnedXP: number;
  onPlayAgain: () => void;
  onClose: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  isOpen,
  outcome,
  winnerName,
  earnedXP,
  onPlayAgain,
  onClose
}) => {
  useEffect(() => {
    if (isOpen && outcome === 'win') {
      try {
        confetti({
          particleCount: 45,
          spread: 70,
          origin: { y: 0.6 },
          disableForReducedMotion: true
        });
      } catch {
        // ignore
      }
    }
    return () => {
      try {
        confetti.reset();
      } catch {
        // ignore
      }
    };
  }, [isOpen, outcome]);

  if (!isOpen || !outcome) return null;

  const isWin = outcome === 'win';
  const isLoss = outcome === 'loss';
  const isDraw = outcome === 'draw';

  const emblemStyle: React.CSSProperties = isWin
    ? {
        background: 'linear-gradient(145deg, #fbbf24, #f59e0b)',
        boxShadow: '0 6px 0 #b45309, 0 14px 28px -6px rgba(245,158,11,0.5)'
      }
    : isLoss
    ? {
        background: 'linear-gradient(145deg, #e11d48, #9f1239)',
        boxShadow: '0 6px 0 #881337, 0 14px 24px -6px rgba(225,29,72,0.5)'
      }
    : {
        background: 'linear-gradient(145deg, #0ea5e9, #0284c7)',
        boxShadow: '0 6px 0 #0369a1, 0 14px 24px -6px rgba(14,165,233,0.4)'
      };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-in fade-in duration-150">
      <div className="card-3d w-full max-w-xs p-6 flex flex-col items-center text-center relative animate-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onClose();
          }}
          aria-label="Cancel"
          className="absolute top-3 right-3 w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            color: 'var(--text-muted)'
          }}
        >
          <X className="w-4 h-4" strokeWidth={2.8} />
        </button>

        {/* 3D Emoji Emblem */}
        <div
          className={`w-22 h-22 rounded-3xl flex items-center justify-center text-5xl mb-4 piece-pop ${
            isLoss ? 'animate-bounce' : isWin ? 'animate-pulse' : ''
          }`}
          style={emblemStyle}
        >
          {isWin ? '🏆' : isLoss ? '☠️' : '🤝'}
        </div>

        <h2
          className="font-display font-bold text-3xl tracking-tight leading-none"
          style={{ color: 'var(--text-main)' }}
        >
          {isWin ? 'YOU WIN!' : isLoss ? 'DEFEAT' : "IT'S A TIE!"}
        </h2>

        <p className="text-sm font-medium mt-1.5" style={{ color: 'var(--text-muted)' }}>
          {isWin
            ? `${winnerName || 'You'} won this round with glory!`
            : isLoss
            ? 'The opponent defeated you this time.'
            : 'Stalemate handshake draw between players.'}
        </p>

        {/* XP Reward Highlight */}
        <div
          className="mt-4 mb-5 px-4 py-2 rounded-2xl border-2 flex items-center gap-2 font-display font-bold text-base tabular-nums"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--accent-primary)'
          }}
        >
          <Sparkles className="w-4 h-4" strokeWidth={2.6} />
          <span>+{earnedXP} XP Earned</span>
        </div>

        {/* Play Again (3D Button) & Cancel */}
        <div className="flex flex-col w-full gap-2.5">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onPlayAgain();
            }}
            className="btn-3d w-full py-3.5 text-base font-display font-bold tracking-wide cursor-pointer flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-5 h-5" strokeWidth={2.6} />
            <span>Play Again</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="btn-3d-surface w-full py-2.5 text-sm font-bold cursor-pointer"
            style={{ color: 'var(--danger)' }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
