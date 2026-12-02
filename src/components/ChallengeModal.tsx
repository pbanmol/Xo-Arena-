import React from 'react';
import { DirectChallenge } from '../types/game';
import { sound } from '../services/sound';
import { Check, Swords, X } from 'lucide-react';

interface ChallengeModalProps {
  challenge: DirectChallenge | null;
  onAccept: (challenge: DirectChallenge) => void;
  onDecline: (challenge: DirectChallenge) => void;
}

export const ChallengeModal: React.FC<ChallengeModalProps> = ({
  challenge,
  onAccept,
  onDecline
}) => {
  if (!challenge) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="card-3d w-full max-w-xs p-6 flex flex-col items-center text-center animate-in zoom-in-95 duration-200">
        {/* Opponent Avatar Medallion */}
        <div className="relative mb-3">
          <div
            className="w-20 h-20 rounded-3xl border-2 flex items-center justify-center text-4xl piece-pop"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--accent-primary)',
              boxShadow: '0 6px 0 var(--border-strong)'
            }}
          >
            {challenge.senderAvatarEmoji || '⚔️'}
          </div>
          <div
            className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-md"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Swords className="w-4 h-4" strokeWidth={2.6} />
          </div>
        </div>

        <h3
          className="font-display font-bold text-2xl tracking-tight leading-tight mt-1"
          style={{ color: 'var(--text-main)' }}
        >
          Battle Invite!
        </h3>

        <div className="mt-2 mb-5">
          <p className="font-display font-bold text-lg leading-snug" style={{ color: 'var(--text-main)' }}>
            {challenge.senderName}
          </p>
          <p
            className="font-mono font-bold text-xs mt-0.5 tabular-nums"
            style={{ color: 'var(--accent-primary)' }}
          >
            UID #{challenge.senderNumericUid || 1}
          </p>
          <p className="text-xs font-medium mt-1.5" style={{ color: 'var(--text-muted)' }}>
            wants to play a 1v1 match!
          </p>
        </div>

        <div className="flex w-full gap-2.5">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onDecline(challenge);
            }}
            className="btn-3d-surface flex-1 py-3 text-sm font-bold"
            style={{ color: 'var(--danger)' }}
          >
            <X className="w-4 h-4" strokeWidth={2.8} />
            <span>Decline</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onAccept(challenge);
            }}
            className="btn-3d flex-1 py-3 text-sm font-display font-bold"
            style={{
              background: 'linear-gradient(180deg, #22c55e, #16a34a)',
              boxShadow: '0 5px 0 #15803d, 0 10px 20px -6px rgba(22,163,74,0.45)'
            }}
          >
            <Check className="w-5 h-5" strokeWidth={2.8} />
            <span>Accept</span>
          </button>
        </div>
      </div>
    </div>
  );
};
