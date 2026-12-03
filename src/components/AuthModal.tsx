import React, { useState, useEffect } from 'react';
import { sound } from '../services/sound';
import { PieceO, PieceX } from './GamePieces';
import { Eye, EyeOff, Lock, LogIn, Mail, User, UserPlus, X, Zap } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  isEntryGate?: boolean;
  onClose: () => void;
  onSignIn: (email: string, pass: string) => Promise<void>;
  onRegister: (email: string, pass: string, fullName: string, avatarEmoji: string) => Promise<void>;
  onContinueGuest: () => void;
}

const REG_EMOJIS = ['🤖', '🥷', '👑', '⚡', '🐉', '🎯', '🦁', '🔥', '💀', '🐺', '🚀', '💎'];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  isEntryGate = false,
  onClose,
  onSignIn,
  onRegister,
  onContinueGuest
}) => {
  const [tab, setTab] = useState<'signin' | 'register'>('signin');
  const [fullName, setFullName] = useState('');
  const [selectedEmoji, setSelectedEmoji] = useState('🤖');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  // Capture full viewport height when keyboard is closed so the card stays dead-center
  // and NEVER shifts up or down when the mobile soft keyboard opens.
  const [stableMinHeight, setStableMinHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 720
  );

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const updateHeightIfNoInputFocused = () => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
        setStableMinHeight(window.innerHeight);
      }
    };

    updateHeightIfNoInputFocused();
    window.addEventListener('orientationchange', updateHeightIfNoInputFocused);
    window.addEventListener('resize', updateHeightIfNoInputFocused);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('orientationchange', updateHeightIfNoInputFocused);
      window.removeEventListener('resize', updateHeightIfNoInputFocused);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    sound.playClick();

    try {
      if (tab === 'signin') {
        if (!email.trim() || !password.trim()) {
          setErrorMsg('Please enter email and password.');
          setLoading(false);
          return;
        }
        await onSignIn(email.trim(), password.trim());
        onClose();
      } else {
        if (!fullName.trim()) {
          setErrorMsg('Please enter your player name.');
          setLoading(false);
          return;
        }
        if (!email.trim() || password.length < 6) {
          setErrorMsg('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        await onRegister(email.trim(), password, fullName.trim(), selectedEmoji);
        onClose();
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (code.includes('user-not-found') || code.includes('wrong-password') || code.includes('invalid-credential')) {
        setErrorMsg('Invalid email or password. Please verify or register.');
      } else if (code.includes('email-already-in-use')) {
        setErrorMsg('This email is already registered. Please Sign In.');
      } else if (code.includes('invalid-email')) {
        setErrorMsg('Please enter a valid email address.');
      } else if (err?.message) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Authentication error. Please check your network connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-auth-modal="true"
      className={`fixed inset-0 z-50 overflow-y-auto overscroll-contain ${
        isEntryGate ? 'bg-[var(--bg-base)]' : 'bg-black/65 backdrop-blur-md'
      }`}
      onFocusCapture={(e) => {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
          setTimeout(() => {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 180);
        }
      }}
    >
      {/* Centered layout anchored to stableMinHeight so it sits perfectly in the middle
          of the screen and never jumps when opening the keyboard */}
      <div
        className="w-full flex flex-col items-center justify-center px-5"
        style={{
          minHeight: `min(100%, ${stableMinHeight}px)`,
          paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
          paddingBottom: 'max(2rem, env(safe-area-inset-bottom))'
        }}
      >
        <div className="card-3d w-full max-w-[380px] p-6 flex flex-col items-center text-center relative">
          {!isEntryGate && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              aria-label="Close"
              className="absolute top-3.5 right-3.5 w-9 h-9 rounded-xl flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                color: 'var(--text-muted)'
              }}
            >
              <X className="w-4 h-4" strokeWidth={2.8} />
            </button>
          )}

          {/* Playful 3D Brand Stage */}
          <div className="relative flex items-center justify-center gap-3 mb-3">
            <div className="w-9 h-9 -rotate-12 float-gentle opacity-90">
              <PieceX className="w-full h-full" animate={false} />
            </div>

            <div className="relative">
              <div
                className="absolute -inset-1.5 rounded-[22px] opacity-30 blur-md pointer-events-none"
                style={{
                  background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))'
                }}
              />
              <div
                className="relative w-16 h-16 rounded-2xl p-[3px]"
                style={{
                  background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
                  boxShadow: '0 5px 0 var(--accent-primary-dark)'
                }}
              >
                <img
                  src="/icon.png"
                  alt="XO Arena"
                  className="w-full h-full object-cover rounded-[13px]"
                />
              </div>
            </div>

            <div className="w-9 h-9 rotate-12 float-gentle opacity-90" style={{ animationDelay: '0.6s' }}>
              <PieceO className="w-full h-full" animate={false} />
            </div>
          </div>

          <h2
            className="font-display font-bold text-3xl tracking-tight leading-none"
            style={{ color: 'var(--text-main)' }}
          >
            XO ARENA
          </h2>
          <p className="text-xs font-medium mt-1.5 mb-5" style={{ color: 'var(--text-muted)' }}>
            {tab === 'signin'
              ? 'Sign in to play online & save rank'
              : 'Create your player profile'}
          </p>

          {/* 3D Segmented Switcher */}
          <div
            className="w-full grid grid-cols-2 gap-2 p-1.5 rounded-2xl border-2 mb-5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)'
            }}
          >
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setTab('signin');
                setErrorMsg('');
              }}
              className={`h-11 rounded-xl text-sm font-display font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                tab === 'signin' ? 'text-white' : ''
              }`}
              style={
                tab === 'signin'
                  ? {
                      backgroundColor: 'var(--accent-primary)',
                      boxShadow: '0 3px 0 var(--accent-primary-dark)'
                    }
                  : { color: 'var(--text-muted)' }
              }
            >
              <LogIn className="w-4 h-4 flex-shrink-0" strokeWidth={2.6} />
              <span className="whitespace-nowrap">Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setTab('register');
                setErrorMsg('');
              }}
              className={`h-11 rounded-xl text-sm font-display font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                tab === 'register' ? 'text-white' : ''
              }`}
              style={
                tab === 'register'
                  ? {
                      backgroundColor: 'var(--accent-primary)',
                      boxShadow: '0 3px 0 var(--accent-primary-dark)'
                    }
                  : { color: 'var(--text-muted)' }
              }
            >
              <UserPlus className="w-4 h-4 flex-shrink-0" strokeWidth={2.6} />
              <span className="whitespace-nowrap">Register</span>
            </button>
          </div>

          {errorMsg && (
            <div className="w-full mb-4 px-3.5 py-2.5 rounded-2xl bg-rose-500/15 border-2 border-rose-500/35 text-rose-600 dark:text-rose-400 text-xs text-left font-bold leading-snug">
              {errorMsg}
            </div>
          )}

          {/* Form — 16px (text-base) inputs prevent iPhone Safari auto-zoom */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 w-full text-left" noValidate>
            {tab === 'register' && (
              <>
                <div>
                  <label className="text-xs font-bold block mb-1.5" style={{ color: 'var(--text-main)' }}>
                    Player Name
                  </label>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 pointer-events-none" style={{ color: 'var(--text-muted)' }}>
                      <User className="w-4 h-4" strokeWidth={2.4} />
                    </span>
                    <input
                      type="text"
                      name="name"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your name"
                      maxLength={20}
                      className="w-full h-12 pl-10 pr-3.5 rounded-2xl border-2 text-base outline-none font-semibold transition-colors focus:border-[var(--accent-primary)]"
                      style={{
                        backgroundColor: 'var(--bg-surface-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-main)'
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold block mb-1.5" style={{ color: 'var(--text-main)' }}>
                    Pick Avatar
                  </label>
                  <div
                    className="grid grid-cols-6 gap-1.5 p-2 rounded-2xl border-2"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)'
                    }}
                  >
                    {REG_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setSelectedEmoji(emoji);
                        }}
                        className={`h-10 rounded-xl flex items-center justify-center text-xl transition-transform active:scale-90 cursor-pointer ${
                          selectedEmoji === emoji
                            ? 'border-2 border-[var(--accent-primary)] bg-[var(--bg-card)] shadow-sm scale-105'
                            : 'border-2 border-transparent'
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="text-xs font-bold block mb-1.5" style={{ color: 'var(--text-main)' }}>
                Email
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 pointer-events-none" style={{ color: 'var(--text-muted)' }}>
                  <Mail className="w-4 h-4" strokeWidth={2.4} />
                </span>
                <input
                  type="email"
                  name="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value.replace(/\s+/g, ''))}
                  placeholder="name@example.com"
                  className="w-full h-12 pl-10 pr-3.5 rounded-2xl border-2 text-base font-medium outline-none transition-colors focus:border-[var(--accent-primary)]"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)'
                  }}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold block mb-1.5" style={{ color: 'var(--text-main)' }}>
                Password
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 pointer-events-none" style={{ color: 'var(--text-muted)' }}>
                  <Lock className="w-4 h-4" strokeWidth={2.4} />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full h-12 pl-10 pr-12 rounded-2xl border-2 text-base font-medium outline-none transition-colors focus:border-[var(--accent-primary)]"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-main)'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 w-10 h-10 flex items-center justify-center rounded-xl opacity-75 hover:opacity-100 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" strokeWidth={2.4} />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={2.4} />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-3d w-full h-12 mt-1 text-base font-display font-bold tracking-wide disabled:opacity-50"
            >
              {loading ? 'Please wait...' : tab === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="flex items-center gap-3 w-full my-4">
            <div className="flex-1 h-0.5 rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }} />
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              or
            </span>
            <div className="flex-1 h-0.5 rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }} />
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onContinueGuest();
              onClose();
            }}
            className="btn-3d-surface w-full h-11 text-xs font-bold"
          >
            <Zap className="w-4 h-4" strokeWidth={2.6} style={{ color: 'var(--accent-primary)' }} />
            <span>Play as Guest (Offline)</span>
          </button>
        </div>

        {/* Clean Grounding Footer */}
        <p
          className="mt-5 text-[11px] font-bold tracking-wider text-center"
          style={{ color: 'var(--text-muted)' }}
        >
          XO ARENA v1.0.0 · MADE BY PBX
        </p>
      </div>
    </div>
  );
};
