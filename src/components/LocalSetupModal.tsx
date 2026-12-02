import React, { useState, useEffect } from 'react';
import { sound } from '../services/sound';
import { PieceO, PieceX } from './GamePieces';
import { Play, Users, X } from 'lucide-react';

interface LocalSetupModalProps {
  isOpen: boolean;
  defaultNameX: string;
  onStart: (nameX: string, nameO: string) => void;
  onCancel: () => void;
}

export const LocalSetupModal: React.FC<LocalSetupModalProps> = ({
  isOpen,
  defaultNameX,
  onStart,
  onCancel
}) => {
  const [nameX, setNameX] = useState(defaultNameX || 'Player 1');
  const [nameO, setNameO] = useState('Player 2');

  useEffect(() => {
    if (isOpen) {
      setNameX(defaultNameX || 'Player 1');
    }
  }, [isOpen, defaultNameX]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    onStart(nameX.trim() || 'Player 1', nameO.trim() || 'Player 2');
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/65 backdrop-blur-sm animate-in fade-in duration-150"
      style={{
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        paddingLeft: '1rem',
        paddingRight: '1rem'
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="card-3d w-full max-w-sm mx-auto mt-6 sm:mt-14 p-6 flex flex-col items-center text-center relative animate-in zoom-in-95 duration-200"
      >
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onCancel();
          }}
          aria-label="Close"
          className="absolute top-3.5 right-3.5 w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
          style={{
            backgroundColor: 'var(--bg-surface-elevated)',
            color: 'var(--text-muted)'
          }}
        >
          <X className="w-4 h-4" strokeWidth={2.8} />
        </button>

        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center text-white mb-3"
          style={{
            background: 'linear-gradient(145deg, var(--accent-secondary), var(--accent-secondary-dark))',
            boxShadow: '0 5px 0 var(--accent-secondary-dark)'
          }}
        >
          <Users className="w-8 h-8" strokeWidth={2.4} />
        </div>

        <h3
          className="font-display font-bold text-2xl tracking-tight leading-tight"
          style={{ color: 'var(--text-main)' }}
        >
          2 Players
        </h3>
        <p className="text-xs font-medium mt-1 mb-5" style={{ color: 'var(--text-muted)' }}>
          Pass & play on the same screen
        </p>

        <div className="flex flex-col gap-3.5 w-full mb-6 text-left">
          <div>
            <label
              className="flex items-center gap-2 text-xs font-bold mb-1.5"
              style={{ color: 'var(--text-main)' }}
            >
              <span className="w-5 h-5 inline-flex items-center justify-center">
                <PieceX className="w-5 h-5" animate={false} />
              </span>
              <span>Player 1 (X)</span>
            </label>
            <input
              type="text"
              value={nameX}
              onChange={(e) => setNameX(e.target.value)}
              placeholder="Player 1"
              maxLength={15}
              className="w-full h-12 px-4 rounded-2xl border-2 text-base font-bold outline-none transition-colors focus:border-[var(--accent-primary)]"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
            />
          </div>

          <div>
            <label
              className="flex items-center gap-2 text-xs font-bold mb-1.5"
              style={{ color: 'var(--text-main)' }}
            >
              <span className="w-5 h-5 inline-flex items-center justify-center">
                <PieceO className="w-5 h-5" animate={false} />
              </span>
              <span>Player 2 (O)</span>
            </label>
            <input
              type="text"
              value={nameO}
              onChange={(e) => setNameO(e.target.value)}
              placeholder="Player 2"
              maxLength={15}
              className="w-full h-12 px-4 rounded-2xl border-2 text-base font-bold outline-none transition-colors focus:border-[var(--accent-secondary)]"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-main)'
              }}
            />
          </div>
        </div>

        <div className="flex w-full gap-2.5">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onCancel();
            }}
            className="btn-3d-surface flex-1 py-3 text-sm font-bold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-3d flex-[1.4] py-3 text-base font-display font-bold"
          >
            <Play className="w-5 h-5 fill-current" strokeWidth={2.4} />
            <span>Start Game</span>
          </button>
        </div>
      </form>
    </div>
  );
};
