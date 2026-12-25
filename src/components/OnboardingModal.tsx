import React, { useState } from 'react';
import { sound } from '../services/sound';
import { Award, ChevronRight, Crown, Gamepad2, ShieldCheck, Sparkles, X, Zap } from 'lucide-react';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ONBOARDING_STEPS = [
  {
    icon: Sparkles,
    color: '#3b82f6',
    title: 'Welcome to XO Arena!',
    desc: 'The ultimate lightning-fast multiplayer tic-tac-toe battleground with real-time matchmaking, private rooms, and zero lag.'
  },
  {
    icon: Zap,
    color: '#f59e0b',
    title: 'Instant Quick Match & Private Rooms',
    desc: 'Jump into instant matches with online players worldwide or create a private 6-digit room to challenge your friends securely.'
  },
  {
    icon: Crown,
    color: '#10b981',
    title: '30-Day Ad-Free Passes',
    desc: 'Support the arena and enjoy uninterrupted gameplay for 30 days via instant UPI payment or quick pre-loaded rewarded ads.'
  },
  {
    icon: Award,
    color: '#ec4899',
    title: 'Level Up & Climb the Leaderboard',
    desc: 'Earn XP, win matches against classic or hard AI bots, and secure your spot at the top of the global player leaderboard.'
  }
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ isOpen, onClose }) => {
  const [currentStep, setCurrentStep] = useState(0);

  if (!isOpen) return null;

  const step = ONBOARDING_STEPS[currentStep];
  const StepIcon = step.icon;
  const isLast = currentStep === ONBOARDING_STEPS.length - 1;

  const handleNext = () => {
    sound.playClick();
    if (isLast) {
      onClose();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.65)' }}>
      <div
        className="card-3d w-full max-w-sm rounded-[32px] p-6 flex flex-col gap-5 text-center relative overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-subtle)'
        }}
      >
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onClose();
          }}
          aria-label="Skip Tutorial"
          className="absolute top-4 right-4 w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
          style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
        >
          <X size={18} strokeWidth={2.5} />
        </button>

        <div className="flex items-center justify-center pt-2">
          <div
            className="w-20 h-20 rounded-[28px] flex items-center justify-center text-white shadow-lg"
            style={{
              background: `linear-gradient(135deg, ${step.color}, #1e293b)`,
              boxShadow: `0 8px 20px ${step.color}40`
            }}
          >
            <StepIcon size={36} strokeWidth={2.4} />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-display font-bold text-xl leading-tight" style={{ color: 'var(--text-main)' }}>
            {step.title}
          </h3>
          <p className="text-xs font-medium leading-relaxed px-1" style={{ color: 'var(--text-muted)' }}>
            {step.desc}
          </p>
        </div>

        {/* Step Dots */}
        <div className="flex items-center justify-center gap-1.5 py-1">
          {ONBOARDING_STEPS.map((_, idx) => (
            <div
              key={idx}
              className="h-2 rounded-full transition-all duration-300"
              style={{
                width: idx === currentStep ? '24px' : '8px',
                backgroundColor: idx === currentStep ? 'var(--accent-primary)' : 'var(--border-subtle)'
              }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={handleNext}
          className="w-full h-12 rounded-2xl btn-3d text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <span>{isLast ? "Let's Play!" : 'Continue'}</span>
          {!isLast && <ChevronRight size={18} strokeWidth={2.6} />}
        </button>
      </div>
    </div>
  );
};
