import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { UpgradeRequest, UserProfile } from '../types/game';
import {
  acquireAdminSessionLock,
  ADMIN_EMAIL,
  isAuthorizedAdminUser,
  listenToAllRegisteredUsers,
  listenToUpgradeRequests,
  refreshAdminSessionLock,
  releaseAdminSessionLock,
  reviewUpgradeRequest,
  setUserPremiumStatus,
  updatePremiumPriceINR,
  UPGRADE_UPI_ID,
  verifyAdminPassword
} from '../services/firebase';
import { sound } from '../services/sound';
import {
  Check,
  Crown,
  Eye,
  EyeOff,
  Image as ImageIcon,
  IndianRupee,
  KeyRound,
  Lock,
  Search,
  ShieldCheck,
  Users,
  X,
  XCircle
} from 'lucide-react';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  premiumPrice: number;
  onPriceUpdated: (newPrice: number) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  premiumPrice,
  onPriceUpdated,
  onToast
}) => {
  // Password unlock stays strictly in React memory (re-locks on close/reload)
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [isCheckingPassword, setIsCheckingPassword] = useState(false);

  const [section, setSection] = useState<'requests' | 'users' | 'price'>('requests');
  const [requests, setRequests] = useState<UpgradeRequest[]>([]);
  const [reqFilter, setReqFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [priceInput, setPriceInput] = useState(String(premiumPrice));
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [adminDataError, setAdminDataError] = useState('');

  const isFirebaseAdmin = isAuthorizedAdminUser(currentUser);

  useEffect(() => {
    setPriceInput(String(premiumPrice));
  }, [premiumPrice]);

  useEffect(() => {
    if (!isOpen) {
      setIsUnlocked(false);
      setPasswordInput('');
      setPasswordError('');
      setAdminDataError('');
      setPreviewImg(null);
      return;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isUnlocked) return;

    const sessionId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let active = true;
    let unsubRequests: (() => void) | null = null;
    let unsubUsers: (() => void) | null = null;
    let heartbeatTimer: any = null;

    setAdminDataError('');

    const startListeners = () => {
      unsubRequests = listenToUpgradeRequests(
        (list) => {
          if (active) setRequests(list);
        },
        (err) => {
          if (active) setAdminDataError(err?.message || 'Sign in as admin account to view requests.');
        }
      );
      unsubUsers = listenToAllRegisteredUsers(
        (list) => {
          if (active) setUsers(list);
        },
        (err) => {
          if (active) setAdminDataError((prev) => prev || err?.message || 'Could not load users.');
        }
      );
    };

    if (isFirebaseAdmin) {
      acquireAdminSessionLock(sessionId).then((res) => {
        if (!active) return;
        if (!res.acquired) {
          setAdminDataError(res.reason || 'Another admin session is active.');
          return;
        }
        heartbeatTimer = setInterval(() => {
          refreshAdminSessionLock(sessionId);
        }, 15000);
        startListeners();
      });
    } else {
      startListeners();
    }

    return () => {
      active = false;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (unsubRequests) unsubRequests();
      if (unsubUsers) unsubUsers();
      if (isFirebaseAdmin) {
        releaseAdminSessionLock(sessionId);
      }
    };
  }, [isOpen, isUnlocked, isFirebaseAdmin]);

  if (!isOpen) return null;

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    setPasswordError('');
    setIsCheckingPassword(true);
    try {
      const ok = await verifyAdminPassword(passwordInput.trim());
      if (ok) {
        setIsUnlocked(true);
        setPasswordInput('');
        onToast('Admin Center unlocked!', 'success');
      } else {
        setPasswordError('Incorrect admin password. Please try again.');
      }
    } finally {
      setIsCheckingPassword(false);
    }
  };

  const filteredRequests = requests.filter((req) => {
    if (reqFilter === 'all') return true;
    return req.status === reqFilter;
  });

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.displayName || '').toLowerCase().includes(q) ||
      String(u.numericUid || '').includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  const handleDecision = async (req: UpgradeRequest, decision: 'approved' | 'rejected') => {
    sound.playClick();
    setBusyUid(req.uid);
    try {
      await reviewUpgradeRequest(
        req.uid,
        decision,
        decision === 'rejected' ? 'UTR payment could not be verified. Please check & resubmit.' : undefined
      );
      onToast(
        decision === 'approved'
          ? `${req.displayName} upgraded to Ad-Free!`
          : `Rejected request from ${req.displayName}.`,
        decision === 'approved' ? 'success' : 'info'
      );
    } catch (err: any) {
      onToast(err?.message || 'Action failed. Sign in with admin email & check rules.', 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleUserPremium = async (u: UserProfile) => {
    sound.playClick();
    const nextState = !Boolean(u.isPremium || u.adFree);
    setBusyUid(u.uid);
    try {
      await setUserPremiumStatus(u.uid, nextState);
      onToast(
        nextState
          ? `${u.displayName} is now Ad-Free!`
          : `Removed Ad-Free from ${u.displayName}.`,
        'success'
      );
    } catch (err: any) {
      onToast(err?.message || 'Failed to update user status.', 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    const parsed = Math.round(Number(priceInput));
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 9999) {
      onToast('Enter a valid price between ₹1 and ₹9999.', 'error');
      return;
    }

    setIsSavingPrice(true);
    try {
      const saved = await updatePremiumPriceINR(parsed);
      onPriceUpdated(saved);
      onToast(`Live Premium Price updated to ₹${saved}!`, 'success');
    } catch (err: any) {
      onPriceUpdated(parsed);
      onToast(err?.message || 'Price saved locally; sign in as admin to sync globally.', 'error');
    } finally {
      setIsSavingPrice(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="card-3d w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-[30px] sm:rounded-[30px] p-5 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
              style={{
                background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                boxShadow: '0 4px 0 #1d4ed8'
              }}
            >
              <ShieldCheck size={20} strokeWidth={2.5} />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-lg leading-tight truncate" style={{ color: 'var(--text-main)' }}>
                Admin Center
              </h3>
              <p className="text-[11px] font-mono font-semibold truncate" style={{ color: 'var(--text-muted)' }}>
                {isUnlocked ? 'Unlocked · Live Control' : 'Password Required'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="Close Admin Center"
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer flex-shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-muted)' }}
          >
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>

        {/* Password Gate */}
        {!isUnlocked ? (
          <form onSubmit={handleUnlockSubmit} className="flex flex-col gap-3">
            <div
              className="p-4 rounded-2xl border-2 flex flex-col items-center text-center gap-2"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              <KeyRound size={30} strokeWidth={2.3} style={{ color: 'var(--accent-primary)' }} />
              <div className="font-display font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                Enter Admin Password
              </div>
              <p className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Unlock live Premium price control, payment approvals & user Ad-Free management.
              </p>
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setPasswordError('');
                }}
                placeholder="Admin password"
                autoComplete="off"
                required
                className="w-full h-12 pl-4 pr-11 rounded-2xl border-2 text-sm font-bold outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: passwordError ? 'var(--danger)' : 'var(--border-subtle)',
                  color: 'var(--text-main)'
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {passwordError && (
              <div className="text-xs font-bold text-rose-500 text-center">{passwordError}</div>
            )}

            <button
              type="submit"
              disabled={isCheckingPassword}
              className="w-full h-12 rounded-2xl btn-3d text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                ['--btn-ledge' as any]: '#1d4ed8'
              }}
            >
              <Lock size={16} strokeWidth={2.6} />
              <span>{isCheckingPassword ? 'Verifying...' : 'Unlock Admin Center'}</span>
            </button>
          </form>
        ) : (
          <>
            {!isFirebaseAdmin && (
              <div
                className="p-3 rounded-2xl border text-[11px] font-medium leading-relaxed"
                style={{
                  backgroundColor: 'rgba(245,158,11,0.12)',
                  borderColor: '#f59e0b',
                  color: 'var(--text-main)'
                }}
              >
                Tip: Sign in with <span className="font-mono font-bold">{ADMIN_EMAIL}</span> so Firestore lets you approve payments & sync global prices.
              </div>
            )}

            {adminDataError && (
              <div
                className="p-3 rounded-2xl border text-[11px] font-semibold text-rose-500"
                style={{ backgroundColor: 'rgba(244,63,94,0.08)', borderColor: 'var(--danger)' }}
              >
                {adminDataError}
              </div>
            )}

            {/* Main 3 Tabs */}
            <div
              className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border-2"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              {(
                [
                  { id: 'requests', label: 'Requests', Icon: ShieldCheck },
                  { id: 'users', label: 'Users', Icon: Users },
                  { id: 'price', label: 'Price', Icon: IndianRupee }
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setSection(id);
                    }}
                    className={`h-10 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-all ${
                      active ? 'text-white shadow-sm' : ''
                    }`}
                    style={
                      active
                        ? { backgroundColor: 'var(--accent-primary)' }
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    <Icon size={14} strokeWidth={2.5} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: PAYMENT REQUESTS */}
            {section === 'requests' && (
              <>
                <div
                  className="grid grid-cols-4 gap-1 p-1 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)'
                  }}
                >
                  {(['pending', 'approved', 'rejected', 'all'] as const).map((tab) => {
                    const count =
                      tab === 'all' ? requests.length : requests.filter((r) => r.status === tab).length;
                    const active = reqFilter === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setReqFilter(tab);
                        }}
                        className={`h-8 rounded-lg font-display font-bold text-[10px] capitalize cursor-pointer ${
                          active ? 'text-white shadow-sm' : ''
                        }`}
                        style={
                          active
                            ? { backgroundColor: 'var(--accent-primary)' }
                            : { color: 'var(--text-muted)' }
                        }
                      >
                        {tab} ({count})
                      </button>
                    );
                  })}
                </div>

                {filteredRequests.length === 0 ? (
                  <div
                    className="py-8 text-center text-xs font-semibold rounded-2xl border"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)'
                    }}
                  >
                    No {reqFilter === 'all' ? '' : reqFilter} upgrade requests found.
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filteredRequests.map((req) => (
                      <div
                        key={req.uid}
                        className="p-3.5 rounded-2xl border-2 flex flex-col gap-2.5"
                        style={{
                          backgroundColor: 'var(--bg-surface-elevated)',
                          borderColor: 'var(--border-subtle)'
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm truncate" style={{ color: 'var(--text-main)' }}>
                              {req.displayName} {req.numericUid ? `#${req.numericUid}` : ''}
                            </div>
                            <div className="text-[11px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
                              {req.email || req.uid}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-display font-bold uppercase px-2 py-0.5 rounded-lg flex-shrink-0 ${
                              req.status === 'approved'
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : req.status === 'rejected'
                                ? 'bg-rose-500/15 text-rose-500'
                                : 'bg-amber-500/15 text-amber-500'
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>

                        <div
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
                          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                        >
                          <span className="font-mono font-bold truncate" style={{ color: 'var(--text-main)' }}>
                            UTR: {req.utrNumber}
                          </span>
                          <span className="font-display font-bold flex-shrink-0" style={{ color: 'var(--accent-primary)' }}>
                            ₹{req.amount || premiumPrice}
                          </span>
                        </div>

                        {req.screenshotDataUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewImg(req.screenshotDataUrl || null)}
                            className="h-9 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-display font-bold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--bg-card)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-main)'
                            }}
                          >
                            <ImageIcon size={14} strokeWidth={2.5} style={{ color: 'var(--accent-primary)' }} />
                            <span>View Payment Screenshot</span>
                          </button>
                        )}

                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={busyUid === req.uid || req.status === 'approved'}
                            onClick={() => handleDecision(req, 'approved')}
                            className="flex-1 h-10 rounded-xl btn-3d text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            style={{
                              background: 'linear-gradient(180deg, #22c55e, #16a34a)',
                              boxShadow: '0 4px 0 #15803d'
                            }}
                          >
                            <Check size={15} strokeWidth={2.8} />
                            <span>{req.status === 'approved' ? 'Approved' : 'Approve'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyUid === req.uid || req.status === 'rejected'}
                            onClick={() => handleDecision(req, 'rejected')}
                            className="flex-1 h-10 rounded-xl btn-3d-surface font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            style={{ color: 'var(--danger)' }}
                          >
                            <XCircle size={15} strokeWidth={2.5} />
                            <span>{req.status === 'rejected' ? 'Rejected' : 'Reject'}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* TAB 2: MANAGE USER PREMIUM / AD-FREE STATUS */}
            {section === 'users' && (
              <div className="flex flex-col gap-3">
                <div className="relative">
                  <Search
                    size={16}
                    strokeWidth={2.5}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search player name or #UID"
                    className="w-full h-11 pl-10 pr-4 rounded-2xl border-2 text-xs font-bold outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)'
                    }}
                  />
                </div>

                {filteredUsers.length === 0 ? (
                  <div
                    className="py-8 text-center text-xs font-semibold rounded-2xl border"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)'
                    }}
                  >
                    No registered users found.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {filteredUsers.map((u) => {
                      const active = Boolean(u.isPremium || u.adFree);
                      return (
                        <div
                          key={u.uid}
                          className="p-3 rounded-2xl border-2 flex items-center justify-between gap-2"
                          style={{
                            backgroundColor: 'var(--bg-surface-elevated)',
                            borderColor: active ? 'var(--success)' : 'var(--border-subtle)'
                          }}
                        >
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm truncate flex items-center gap-1.5" style={{ color: 'var(--text-main)' }}>
                              <span className="truncate">{u.displayName}</span>
                              {active && <Crown size={13} className="text-amber-500 flex-shrink-0" />}
                            </div>
                            <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                              #{u.numericUid || '-'} · LVL {u.level || 1}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={busyUid === u.uid}
                            onClick={() => handleToggleUserPremium(u)}
                            className={`h-9 px-3 rounded-xl font-display font-bold text-[11px] flex-shrink-0 cursor-pointer disabled:opacity-50 ${
                              active ? 'btn-3d-surface' : 'btn-3d text-white'
                            }`}
                            style={
                              active
                                ? { color: 'var(--danger)' }
                                : {
                                    background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                                    ['--btn-ledge' as any]: '#15803d'
                                  }
                            }
                          >
                            {busyUid === u.uid ? '...' : active ? 'Remove Ad-Free' : 'Grant Ad-Free'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: LIVE PREMIUM PRICE & UPI SETTINGS */}
            {section === 'price' && (
              <form onSubmit={handleSavePrice} className="flex flex-col gap-3">
                <div
                  className="p-4 rounded-2xl border-2 flex flex-col gap-3"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)'
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                      Ad-Free Upgrade Price (₹)
                    </span>
                    <span className="font-display font-bold text-sm" style={{ color: 'var(--accent-primary)' }}>
                      Live: ₹{premiumPrice}
                    </span>
                  </div>

                  <input
                    type="number"
                    min={1}
                    max={9999}
                    step={1}
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    placeholder="49"
                    required
                    className="w-full h-12 px-4 rounded-2xl border-2 text-base font-mono font-bold outline-none"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)'
                    }}
                  />

                  <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    <span>Active FamPay UPI</span>
                    <span className="font-bold" style={{ color: 'var(--text-main)' }}>{UPGRADE_UPI_ID}</span>
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingPrice}
                    className="w-full h-11 rounded-2xl btn-3d text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    <Check size={16} strokeWidth={2.8} />
                    <span>{isSavingPrice ? 'Saving Live Price...' : 'Save Live Price'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setIsUnlocked(false);
                  }}
                  className="w-full h-10 rounded-2xl border-2 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                >
                  <Lock size={14} strokeWidth={2.5} />
                  <span>Lock Admin Center</span>
                </button>
              </form>
            )}
          </>
        )}
      </div>

      {/* Screenshot Zoom Preview */}
      {previewImg && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <img
            src={previewImg}
            alt="Payment Screenshot Preview"
            className="max-w-full max-h-[85vh] rounded-2xl border-2 border-white/20 object-contain"
          />
        </div>
      )}
    </div>
  );
};
