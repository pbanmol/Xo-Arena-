import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { UpgradeRequest, UserProfile } from '../types/game';
import {
  acquireAdminSessionLock,
  ADMIN_EMAIL,
  claimAdminDeviceLock,
  isAuthorizedAdminUser,
  isValidUpiId,
  listenToAllRegisteredUsers,
  listenToUpgradeRequests,
  refreshAdminSessionLock,
  releaseAdminDeviceLock,
  releaseAdminSessionLock,
  reviewUpgradeRequest,
  setUserPremiumStatus,
  updateLiveUpiId,
  updatePremiumPriceINR,
  UPGRADE_UPI_ID,
  verifyAdminPassword
} from '../services/firebase';
import { sound } from '../services/sound';
import {
  Check,
  CheckCircle2,
  Crown,
  Database,
  Edit3,
  Eye,
  EyeOff,
  Gift,
  Image as ImageIcon,
  IndianRupee,
  KeyRound,
  Lock,
  LogIn,
  Search,
  Send,
  ShieldCheck,
  Users,
  X,
  XCircle
} from 'lucide-react';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  initialUnlocked?: boolean;
  premiumPrice: number;
  upiId: string;
  onPriceUpdated: (newPrice: number) => void;
  onUpiUpdated: (newUpiId: string) => void;
  onOpenAuth?: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  initialUnlocked = false,
  premiumPrice,
  upiId = UPGRADE_UPI_ID,
  onPriceUpdated,
  onUpiUpdated,
  onOpenAuth,
  onToast
}) => {
  const [isUnlocked, setIsUnlocked] = useState(initialUnlocked);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [isCheckingPassword, setIsCheckingPassword] = useState(false);

  const [section, setSection] = useState<'requests' | 'users' | 'pricing'>('pricing');
  const [requests, setRequests] = useState<UpgradeRequest[]>([]);
  const [reqFilter, setReqFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');

  // Pricing & UPI State
  const [priceInput, setPriceInput] = useState(String(premiumPrice));
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [isEditingUpi, setIsEditingUpi] = useState(false);
  const [upiInput, setUpiInput] = useState(upiId || UPGRADE_UPI_ID);
  const [isSavingUpi, setIsSavingUpi] = useState(false);

  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [needsAdminSignIn, setNeedsAdminSignIn] = useState(false);
  const [sessionNotice, setSessionNotice] = useState('');
  const [isResettingLock, setIsResettingLock] = useState(false);

  const isFirebaseAdmin = isAuthorizedAdminUser(currentUser);
  const activeUpi = (upiId || UPGRADE_UPI_ID).trim() || UPGRADE_UPI_ID;
  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const pendingCount = pendingRequests.length;
  const latestPending = pendingRequests[0] || null;

  useEffect(() => {
    setPriceInput(String(premiumPrice));
  }, [premiumPrice]);

  useEffect(() => {
    if (!isEditingUpi) {
      setUpiInput(activeUpi);
    }
  }, [activeUpi, isEditingUpi]);

  useEffect(() => {
    if (!isOpen) {
      setIsUnlocked(false);
      setPasswordInput('');
      setPasswordError('');
      setSessionNotice('');
      setNeedsAdminSignIn(false);
      setPreviewImg(null);
      setIsEditingUpi(false);
      return;
    }
    setIsUnlocked(Boolean(initialUnlocked));
    setSection('pricing');
  }, [isOpen, initialUnlocked]);

  useEffect(() => {
    if (!isOpen || !isUnlocked) return;

    const sessionId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let active = true;
    let unsubRequests: (() => void) | null = null;
    let unsubUsers: (() => void) | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

    setSessionNotice('');
    setNeedsAdminSignIn(!isFirebaseAdmin);

    const startListeners = () => {
      unsubRequests = listenToUpgradeRequests(
        (list) => {
          if (active) {
            setRequests(list);
            setNeedsAdminSignIn(false);
          }
        },
        (err) => {
          if (!active) return;
          if (err?.code === 'admin-auth-required' || err?.code === 'permission-denied') {
            setNeedsAdminSignIn(true);
          } else if (err?.message) {
            setSessionNotice(err.message);
          }
        }
      );

      unsubUsers = listenToAllRegisteredUsers(
        (list) => {
          if (active) setUsers(list);
        },
        () => {
          // keep UI calm if users list is momentarily offline
        }
      );
    };

    if (isFirebaseAdmin) {
      acquireAdminSessionLock(sessionId).then((res) => {
        if (!active) return;
        if (!res.acquired && res.reason) {
          setSessionNotice(res.reason);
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
        await claimAdminDeviceLock(currentUser);
        setIsUnlocked(true);
        setPasswordInput('');
        onToast('Admin device verified & locked!', 'success');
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
      onToast(err?.message || `Sign in with ${ADMIN_EMAIL} to review requests.`, 'error');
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
      const saved = await updatePremiumPriceINR(parsed, activeUpi);
      onPriceUpdated(saved);
      onToast(`Premium Price updated live to ₹${saved}!`, 'success');
    } catch (err: any) {
      onPriceUpdated(parsed);
      onToast(err?.message || 'Price saved locally; sign in as admin to sync globally.', 'error');
    } finally {
      setIsSavingPrice(false);
    }
  };

  const handleSaveUpi = async () => {
    sound.playClick();
    if (!isEditingUpi) {
      setUpiInput(activeUpi);
      setIsEditingUpi(true);
      return;
    }

    const cleaned = upiInput.trim();
    if (!isValidUpiId(cleaned)) {
      onToast('Enter a valid UPI ID (e.g. 7340986216@fam).', 'error');
      return;
    }

    setIsSavingUpi(true);
    try {
      const saved = await updateLiveUpiId(cleaned, premiumPrice);
      onUpiUpdated(saved);
      setIsEditingUpi(false);
      onToast(`Live UPI ID updated to ${saved}!`, 'success');
    } catch (err: any) {
      onUpiUpdated(cleaned);
      setIsEditingUpi(false);
      onToast(err?.message || 'UPI saved locally; sign in as admin to sync globally.', 'error');
    } finally {
      setIsSavingUpi(false);
    }
  };

  const handleResetDeviceLock = async () => {
    sound.playClick();
    setIsResettingLock(true);
    try {
      await releaseAdminDeviceLock();
      onToast('Admin device lock cleared.', 'info');
      onClose();
    } catch (err: any) {
      onToast(err?.message || 'Could not reset device lock.', 'error');
    } finally {
      setIsResettingLock(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-[32px] sm:rounded-[32px] p-5 flex flex-col gap-3.5 border-2"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)'
        }}
      >
        {/* Top Header matching reference screenshot */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white flex-shrink-0 shadow-sm"
              style={{
                background: 'linear-gradient(145deg, #2563eb, #0ea5e9)'
              }}
            >
              <ShieldCheck size={24} strokeWidth={2.4} />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-xl leading-tight truncate" style={{ color: 'var(--text-main)' }}>
                Admin Center
              </h3>
              <p className="text-[11px] font-medium leading-snug truncate" style={{ color: 'var(--text-muted)' }}>
                {isUnlocked
                  ? `Live Control · Authorized (${currentUser?.email || ADMIN_EMAIL})`
                  : 'Device Verification Required'}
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
            className="w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer flex-shrink-0 active:scale-95 transition-transform"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-main)' }}
          >
            <X size={18} strokeWidth={2.6} />
          </button>
        </div>

        {/* Password Gate (First-Time Device Claim Only) */}
        {!isUnlocked ? (
          <form onSubmit={handleUnlockSubmit} className="flex flex-col gap-3 pt-1">
            <div
              className="p-5 rounded-2xl border flex flex-col items-center text-center gap-2"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center mb-1"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--accent-primary)' }}
              >
                <KeyRound size={24} strokeWidth={2.3} />
              </div>
              <div className="font-display font-bold text-base" style={{ color: 'var(--text-main)' }}>
                Authorize This Admin Device
              </div>
              <p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Enter the Admin Password once to permanently lock Admin Center access to this phone.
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
                placeholder="Enter admin password"
                autoComplete="off"
                required
                className="w-full h-12 pl-4 pr-11 rounded-2xl border-2 text-sm font-bold outline-none focus:border-[#2563eb]"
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
              className="w-full h-12 rounded-2xl text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
              style={{
                background: 'linear-gradient(135deg, #2563eb, #0ea5e9)'
              }}
            >
              <Lock size={16} strokeWidth={2.5} />
              <span>{isCheckingPassword ? 'Verifying...' : 'Verify & Lock This Device'}</span>
            </button>
          </form>
        ) : (
          <>
            {/* Status Banner (Soft Green when Firebase Admin connected; Clean Sign-In prompt otherwise) */}
            {!needsAdminSignIn ? (
              <div
                className="px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'rgba(22, 163, 74, 0.08)',
                  borderColor: 'rgba(22, 163, 74, 0.45)',
                  color: '#15803d'
                }}
              >
                <CheckCircle2 size={18} strokeWidth={2.4} className="text-emerald-600 flex-shrink-0" />
                <span className="truncate">Authorized Admin Access · Firebase Connected</span>
              </div>
            ) : (
              <div
                className="px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: 'rgba(245, 158, 11, 0.1)',
                  borderColor: 'rgba(245, 158, 11, 0.45)',
                  color: 'var(--text-main)'
                }}
              >
                <span className="font-medium leading-snug">
                  Sign in as <span className="font-mono font-bold">{ADMIN_EMAIL}</span> for live sync.
                </span>
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onClose();
                      onOpenAuth();
                    }}
                    className="h-8 px-3 rounded-xl bg-blue-600 text-white font-display font-bold text-[11px] flex items-center gap-1 flex-shrink-0 cursor-pointer"
                  >
                    <LogIn size={13} strokeWidth={2.5} />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            )}

            {sessionNotice && (
              <div
                className="px-3.5 py-2.5 rounded-2xl border text-[11px] font-semibold"
                style={{
                  backgroundColor: 'rgba(244,63,94,0.08)',
                  borderColor: 'var(--danger)',
                  color: 'var(--danger)'
                }}
              >
                {sessionNotice}
              </div>
            )}

            {/* Rounded Segmented 3-Tab Navigation Bar */}
            <div
              className="grid grid-cols-[1fr_0.85fr_1.15fr] items-center gap-1 p-1.5 rounded-full border"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSection('requests');
                }}
                className={`h-9 px-2 rounded-full font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  section === 'requests' ? 'text-white shadow-sm' : ''
                }`}
                style={
                  section === 'requests'
                    ? { backgroundColor: 'var(--accent-primary)' }
                    : { color: 'var(--text-main)' }
                }
              >
                <ShieldCheck size={14} strokeWidth={2.3} className="flex-shrink-0" />
                <span className="truncate">Requests</span>
                {pendingCount > 0 && (
                  <span
                    className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center flex-shrink-0 ${
                      section === 'requests' ? 'bg-white text-rose-600' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSection('users');
                }}
                className={`h-9 px-2 rounded-full font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  section === 'users' ? 'text-white shadow-sm' : ''
                }`}
                style={
                  section === 'users'
                    ? { backgroundColor: 'var(--accent-primary)' }
                    : { color: 'var(--text-main)' }
                }
              >
                <Users size={14} strokeWidth={2.3} className="flex-shrink-0" />
                <span className="truncate">Users</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSection('pricing');
                }}
                className={`h-9 px-2.5 rounded-full font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  section === 'pricing' ? 'text-white shadow-sm' : ''
                }`}
                style={
                  section === 'pricing'
                    ? { backgroundColor: 'var(--accent-primary)' }
                    : { color: 'var(--text-main)' }
                }
              >
                <IndianRupee size={13} strokeWidth={2.5} className="flex-shrink-0" />
                <span className="truncate">Pricing & UPI</span>
              </button>
            </div>

            {/* TAB 3 (DEFAULT): PRICING & UPI — Matching Reference Screenshot */}
            {section === 'pricing' && (
              <div className="flex flex-col gap-3">
                {/* Card 1: UPI Configuration */}
                <div
                  className="p-4 rounded-[22px] border flex flex-col gap-3"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)'
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Send size={17} strokeWidth={2.3} style={{ color: 'var(--text-main)' }} />
                      <span className="font-display font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                        UPI Configuration
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        if (isEditingUpi) {
                          setUpiInput(activeUpi);
                          setIsEditingUpi(false);
                        } else {
                          setUpiInput(activeUpi);
                          setIsEditingUpi(true);
                        }
                      }}
                      className="text-xs font-display font-bold text-blue-600 flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 size={13} strokeWidth={2.4} />
                      <span>{isEditingUpi ? 'Cancel' : 'Edit'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2.5">
                    {isEditingUpi ? (
                      <input
                        type="text"
                        value={upiInput}
                        onChange={(e) => setUpiInput(e.target.value.replace(/\s+/g, ''))}
                        placeholder="7340986216@fam"
                        autoCapitalize="none"
                        autoCorrect="off"
                        className="flex-1 min-w-0 h-10 px-3 rounded-xl border-2 text-xs font-mono font-bold outline-none focus:border-blue-500"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-main)'
                        }}
                      />
                    ) : (
                      <div className="min-w-0 flex-1 text-xs font-medium truncate" style={{ color: 'var(--text-muted)' }}>
                        Current UPI ID:{' '}
                        <span className="font-mono font-bold" style={{ color: 'var(--text-main)' }}>
                          {activeUpi}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isSavingUpi}
                      onClick={handleSaveUpi}
                      className="h-10 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] active:scale-95 transition-transform text-white font-display font-bold text-xs flex-shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {isSavingUpi ? 'Saving...' : isEditingUpi ? 'Save UPI' : 'Update UPI'}
                    </button>
                  </div>
                </div>

                {/* Card 2: Premium / Ad-Free Price */}
                <form
                  onSubmit={handleSavePrice}
                  className="p-4 rounded-[22px] border flex flex-col gap-3"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)'
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Gift size={17} strokeWidth={2.3} style={{ color: 'var(--text-main)' }} />
                      <span className="font-display font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                        Premium / Ad-Free Price
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-bold" style={{ color: 'var(--text-muted)' }}>
                      Live: ₹{premiumPrice}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <span
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold pointer-events-none"
                        style={{ color: 'var(--text-main)' }}
                      >
                        ₹
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        step={1}
                        value={priceInput}
                        onChange={(e) => setPriceInput(e.target.value)}
                        required
                        className="w-full h-10 pl-7 pr-3 rounded-xl border-2 text-sm font-mono font-bold outline-none focus:border-blue-500"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-main)'
                        }}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSavingPrice}
                      className="h-10 px-4 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] active:scale-95 transition-transform text-white font-display font-bold text-xs flex-shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {isSavingPrice ? 'Saving...' : 'Update Price'}
                    </button>
                  </div>
                </form>

                {/* Card 3: Recent Upgrade Requests Preview */}
                <div
                  className="p-4 rounded-[22px] border flex flex-col gap-2.5"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-subtle)'
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users size={17} strokeWidth={2.3} style={{ color: 'var(--text-main)' }} />
                      <span className="font-display font-bold text-sm" style={{ color: 'var(--text-main)' }}>
                        Recent Upgrade Requests
                      </span>
                    </div>
                    {pendingCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setReqFilter('pending');
                          setSection('requests');
                        }}
                        className="text-[11px] font-display font-bold text-blue-600 cursor-pointer"
                      >
                        View all
                      </button>
                    )}
                  </div>

                  {latestPending ? (
                    <div className="flex flex-col gap-2.5">
                      <div className="text-xs font-medium break-words" style={{ color: 'var(--text-main)' }}>
                        User: <span className="font-bold">{latestPending.displayName}</span>
                        {' · '}UTR: <span className="font-mono font-bold">{latestPending.utrNumber}</span>
                        {' · '}
                        <span className="font-bold" style={{ color: 'var(--accent-primary)' }}>
                          ₹{latestPending.amount || premiumPrice}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyUid === latestPending.uid}
                          onClick={() => handleDecision(latestPending, 'approved')}
                          className="h-9 px-4 rounded-xl bg-[#22c55e] hover:bg-[#16a34a] active:scale-95 transition-transform text-white font-display font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === latestPending.uid}
                          onClick={() => handleDecision(latestPending, 'rejected')}
                          className="h-9 px-4 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] active:scale-95 transition-transform text-white font-display font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs font-medium py-1" style={{ color: 'var(--text-muted)' }}>
                      No pending upgrade requests right now.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 1: FULL PAYMENT REQUESTS */}
            {section === 'requests' && (
              <div className="flex flex-col gap-3">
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
                        className={`h-8 rounded-xl font-display font-bold text-[10px] capitalize cursor-pointer ${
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
                    className="py-8 text-center text-xs font-semibold rounded-[22px] border"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)'
                    }}
                  >
                    No {reqFilter === 'all' ? '' : reqFilter} upgrade requests found.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {filteredRequests.map((req) => (
                      <div
                        key={req.uid}
                        className="p-3.5 rounded-[22px] border flex flex-col gap-2.5"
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
                                ? 'bg-emerald-500/15 text-emerald-600'
                                : req.status === 'rejected'
                                ? 'bg-rose-500/15 text-rose-500'
                                : 'bg-amber-500/15 text-amber-600'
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
                            className="flex-1 h-9 rounded-xl bg-[#22c55e] hover:bg-[#16a34a] text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <Check size={14} strokeWidth={2.8} />
                            <span>{req.status === 'approved' ? 'Approved' : 'Approve'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyUid === req.uid || req.status === 'rejected'}
                            onClick={() => handleDecision(req, 'rejected')}
                            className="flex-1 h-9 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle size={14} strokeWidth={2.5} />
                            <span>{req.status === 'rejected' ? 'Rejected' : 'Reject'}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: MANAGE REGISTERED USERS */}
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
                    className="w-full h-11 pl-10 pr-4 rounded-2xl border text-xs font-bold outline-none focus:border-blue-500"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-main)'
                    }}
                  />
                </div>

                {filteredUsers.length === 0 ? (
                  <div
                    className="py-8 text-center text-xs font-semibold rounded-[22px] border"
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
                          className="p-3 rounded-2xl border flex items-center justify-between gap-2"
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
                              active ? 'bg-rose-500/15 text-rose-500' : 'bg-[#22c55e] text-white'
                            }`}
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

            {/* Footer Sync Strip matching reference screenshot */}
            <div
              className="px-3.5 py-2.5 rounded-2xl border flex items-center gap-2 text-xs font-medium"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)'
              }}
            >
              <Database size={14} strokeWidth={2.2} className="flex-shrink-0" />
              <span className="truncate">
                Live Database Sync · {pendingCount} Pending Request{pendingCount === 1 ? '' : 's'} ·{' '}
                {needsAdminSignIn ? 'Sign In Required' : 'Active'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 px-1 -mt-1">
              <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Secure Session · Admin Device Verified
              </span>
              <button
                type="button"
                disabled={isResettingLock}
                onClick={handleResetDeviceLock}
                className="text-[10px] font-display font-bold cursor-pointer underline-offset-2 hover:underline"
                style={{ color: 'var(--text-muted)' }}
              >
                {isResettingLock ? 'Resetting...' : 'Reset Device Lock'}
              </button>
            </div>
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
