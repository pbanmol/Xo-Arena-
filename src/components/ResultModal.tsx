import React from 'react';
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

export const ResultModal: React.FC<ResultModalProps> = React.memo(({
  isOpen,
  outcome,
  winnerName,
  earnedXP,
  onPlayAgain,
  onClose
}) => {
  if (!isOpen || !outcome) return null;

  const isWin = outcome === 'win';
  const isLoss = outcome === 'loss';

  const emblemStyle: React.CSSProperties = isWin
    ? { backgroundColor: '#f59e0b', borderBottom: '4px solid #b45309' }
    : isLoss
    ? { backgroundColor: '#e11d48', borderBottom: '4px solid #9f1239' }
    : { backgroundColor: '#0284c7', borderBottom: '4px solid #0369a1' };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
    >
      <div className="card-3d w-full max-w-xs p-6 flex flex-col items-center text-center relative">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onClose();
          }}
          aria-label="Cancel"
          className="absolute top-3 right-3 w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            color: 'var(--text-muted)'
          }}
        >
          <X className="w-4 h-4" strokeWidth={2.8} />
        </button>

        <div
          className="w-20 h-20 rounded-3xl flex items-center justify-center text-4xl mb-4"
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
});

ResultModal.displayName = 'ResultModal';
