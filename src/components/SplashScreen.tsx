import React, { useState, useEffect, useRef } from 'react';
import { PieceO, PieceX } from './GamePieces';

interface SplashScreenProps {
  onComplete?: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    let current = 0;
    let completeTimer: ReturnType<typeof setTimeout> | null = null;
    const interval = setInterval(() => {
      const step = current < 60 ? 8 : current < 90 ? 6 : 5;
      current = Math.min(100, current + step);
      setProgress((prev) => Math.max(prev, current));

      if (current >= 100) {
        clearInterval(interval);
        if (!completedRef.current) {
          completedRef.current = true;
          completeTimer = setTimeout(() => {
            onCompleteRef.current?.();
          }, 220);
        }
      }
    }, 50);

    return () => {
      clearInterval(interval);
      if (completeTimer) clearTimeout(completeTimer);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 min-h-[100dvh] flex flex-col items-center justify-center p-6 select-none"
      style={{
        backgroundColor: 'var(--bg-base)',
        color: 'var(--text-main)'
      }}
    >
      <div className="flex flex-col items-center max-w-xs text-center w-full">
        {/* Playful 3D X & O Stage Emblem */}
        <div className="relative mb-6 flex items-center justify-center">
          <div className="absolute -left-10 -top-4 w-11 h-11 float-gentle opacity-90">
            <PieceX size="100%" />
          </div>
          <div
            className="absolute -right-10 -bottom-2 w-11 h-11 float-gentle opacity-90"
            style={{ animationDelay: '0.8s' }}
          >
            <PieceO size="100%" />
          </div>

          <div
            className="w-28 h-28 rounded-[30px] p-1.5 card-3d flex items-center justify-center relative z-10"
            style={{
              background: 'linear-gradient(135deg, var(--player-x), var(--player-o))'
            }}
          >
            <img
              src="/icon.png"
              alt="XO Arena"
              className="w-full h-full object-cover rounded-[22px]"
            />
          </div>
        </div>

        <h1 className="font-display font-bold text-4xl tracking-wide mb-1">
          XO ARENA
        </h1>
        <p className="text-xs font-semibold mb-8" style={{ color: 'var(--text-muted)' }}>
          Made by PBX
        </p>

        {/* Chunky 3D Progress Bar */}
        <div className="w-56 flex flex-col gap-2">
          <div
            className="w-full h-4 rounded-full overflow-hidden p-1 border-2"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)'
            }}
          >
            <div
              className="h-full rounded-full transition-all duration-100 ease-out"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, var(--player-x), var(--player-o))'
              }}
            />
          </div>
          <span
            className="text-xs font-mono font-bold tabular-nums"
            style={{ color: 'var(--accent-primary)' }}
          >
            {progress}%
          </span>
        </div>
      </div>
    </div>
  );
};
