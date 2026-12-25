import React from 'react';
import { sound } from '../services/sound';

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

  const emoji = isWin ? '🏆' : isLoss ? '😔' : '🤝';
  const title = isWin ? 'YOU WIN!' : isLoss ? 'DEFEAT' : "IT'S A DRAW!";
  const subtitle = isWin
    ? `${winnerName || 'You'} won this round!`
    : isLoss
    ? 'Better luck next match.'
    : 'Well matched — stalemate draw.';

  const accentBg = isWin
    ? 'linear-gradient(135deg, #f59e0b, #ea580c)'
    : isLoss
    ? 'linear-gradient(135deg, #f43f5e, #e11d48)'
    : 'linear-gradient(135deg, #0ea5e9, #2563eb)';

  const overlayBg = isWin
    ? 'rgba(15, 23, 42, 0.72)'
    : isLoss
    ? 'rgba(20, 10, 16, 0.76)'
    : 'rgba(15, 23, 42, 0.72)';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 py-10 text-center"
      style={{
        backgroundColor: overlayBg,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)'
      }}
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="flex flex-col items-center max-w-xs w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="text-8xl leading-none select-none mb-5"
          role="img"
          aria-label={isWin ? 'Trophy' : isLoss ? 'Sad face' : 'Handshake'}
        >
          {emoji}
        </div>

        <h2 className="font-display font-bold text-4xl tracking-tight leading-none text-white">
          {title}
        </h2>

        <p className="text-sm font-medium mt-2.5 text-white/80">
          {subtitle}
        </p>

        <p className="font-display font-bold text-base tabular-nums mt-1.5 mb-8 text-amber-300">
          +{earnedXP} XP Earned
        </p>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onPlayAgain();
          }}
          className="h-12 px-10 rounded-full text-white font-display font-bold text-base tracking-wide cursor-pointer active:scale-95 transition-transform"
          style={{ background: accentBg }}
        >
          Continue
        </button>
      </div>
    </div>
  );
});

ResultModal.displayName = 'ResultModal';
