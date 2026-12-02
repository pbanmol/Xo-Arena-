import React from 'react';

interface PieceProps {
  size?: number | string;
  animate?: boolean;
  className?: string;
}

/**
 * Sculpted 3D-shaded rounded "X" game token with specular highlight and extruded depth.
 */
export const PieceX: React.FC<PieceProps> = ({ size = '64%', animate = false, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-label="X"
      className={`${animate ? 'piece-pop' : ''} ${className}`}
      style={{ overflow: 'visible' }}
    >
      {/* 3D Extruded Bottom Shadow */}
      <g transform="translate(0, 6)">
        <line
          x1="22"
          y1="22"
          x2="78"
          y2="78"
          stroke="var(--player-x-dark)"
          strokeWidth="20"
          strokeLinecap="round"
        />
        <line
          x1="78"
          y1="22"
          x2="22"
          y2="78"
          stroke="var(--player-x-dark)"
          strokeWidth="20"
          strokeLinecap="round"
        />
      </g>

      {/* Main Vibrant X Body */}
      <line
        x1="22"
        y1="22"
        x2="78"
        y2="78"
        stroke="var(--player-x)"
        strokeWidth="20"
        strokeLinecap="round"
      />
      <line
        x1="78"
        y1="22"
        x2="22"
        y2="78"
        stroke="var(--player-x)"
        strokeWidth="20"
        strokeLinecap="round"
      />

      {/* Glossy Top Specular Highlights */}
      <line
        x1="24"
        y1="19"
        x2="43"
        y2="38"
        stroke="rgba(255,255,255,0.42)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <line
        x1="76"
        y1="19"
        x2="57"
        y2="38"
        stroke="rgba(255,255,255,0.42)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Sculpted 3D-shaded rounded "O" ring token with glossy highlight and extruded depth.
 */
export const PieceO: React.FC<PieceProps> = ({ size = '64%', animate = false, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-label="O"
      className={`${animate ? 'piece-pop' : ''} ${className}`}
      style={{ overflow: 'visible' }}
    >
      {/* 3D Extruded Bottom Shadow */}
      <circle
        cx="50"
        cy="56"
        r="31"
        stroke="var(--player-o-dark)"
        strokeWidth="19"
      />

      {/* Main Vibrant O Ring */}
      <circle
        cx="50"
        cy="50"
        r="31"
        stroke="var(--player-o)"
        strokeWidth="19"
      />

      {/* Top Specular Gloss Arc */}
      <path
        d="M 29 33 A 29 29 0 0 1 71 33"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * Animated SVG Victory Strike-Through Overlay for any 3-in-a-row winning line on a 3x3 board.
 */
export const WinningStrikeOverlay: React.FC<{ winningLine: number[] }> = ({ winningLine }) => {
  if (!winningLine || winningLine.length !== 3) return null;

  const cellCenter = (idx: number) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    // Centers in a 300x300 viewBox: 50, 150, 250
    return {
      x: 50 + col * 100,
      y: 50 + row * 100
    };
  };

  const start = cellCenter(winningLine[0]);
  const end = cellCenter(winningLine[2]);

  return (
    <svg
      viewBox="0 0 300 300"
      className="pointer-events-none absolute inset-0 w-full h-full z-20 p-3"
      fill="none"
    >
      {/* Soft Glow Underlay */}
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke="#10b981"
        strokeWidth="18"
        strokeLinecap="round"
        opacity="0.35"
        className="strike-draw"
      />
      {/* Crisp Core Line */}
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke="#ffffff"
        strokeWidth="9"
        strokeLinecap="round"
        className="strike-draw"
      />
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke="#10b981"
        strokeWidth="5"
        strokeLinecap="round"
        className="strike-draw"
      />
    </svg>
  );
};
