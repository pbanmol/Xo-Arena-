import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { UpgradeRequest, UserProfile } from '../types/game';
import {
  acquireAdminSessionLock,
  ADMIN_EMAIL,
  claimAdminDeviceLock,
  getPremiumRemainingDays,
  isAuthorizedAdminUser,
  isPremiumActiveNow,
  isValidQrImageSource,
  isValidUpiId,
  listenToAllRegisteredUsers,
  listenToUnityAdAnalytics,
  listenToUpgradeRequests,
  refreshAdminSessionLock,
  releaseAdminDeviceLock,
  releaseAdminSessionLock,
  reviewUpgradeRequest,
  setUserPremiumStatus,
  UnityAdsAnalytics,
  updateAdminPin,
  updateLiveQrImage,
  updateLiveUpiId,
  updatePremiumPriceINR,
  UPGRADE_UPI_ID,
  verifyAdminPassword,
  listenToPremiumPlans,
  savePremiumPlans,
  PremiumPlan,
  DEFAULT_PREMIUM_PLANS
} from '../services/firebase';
import { sound } from '../services/sound';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Crown,
  Database,
  Eye,
  EyeOff,
  Gift,
  Image as ImageIcon,
  IndianRupee,
  KeyRound,
  Link2,
  Lock,
  LogIn,
  PlayCircle,
  QrCode,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Upload,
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
  qrImageUrl?: string;
  onPriceUpdated: (newPrice: number) => void;
  onUpiUpdated: (newUpiId: string) => void;
  onQrUpdated?: (newQrUrl: string) => void;
  onOpenAuth?: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const DARK = {
  backdrop: 'rgba(0, 0, 0, 0.6)',
  shell: 'var(--bg-surface)',
  card: 'var(--bg-surface-elevated)',
  input: 'var(--bg-card)',
  border: 'var(--border-subtle)',
  text: 'var(--text-main)',
  muted: 'var(--text-muted)',
  accent: 'var(--accent-primary)',
  accentHover: 'var(--accent-primary)',
  success: 'var(--success)',
  danger: 'var(--danger)',
  amber: '#f59e0b'
};

function compressQrFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawDataUrl = ev.target?.result;
      if (typeof rawDataUrl !== 'string') {
        reject(new Error('Could not read image file.'));
        return;
      }

      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 512;
          let width = img.width || maxDim;
          let height = img.height || maxDim;
          if (width > height && width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Could not process image.'));
            return;
          }

          // White backing keeps transparent PNG QR codes crisp and scannable
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          let out = canvas.toDataURL('image/jpeg', 0.8);
          if (out.length > 340000) {
            out = canvas.toDataURL('image/jpeg', 0.62);
          }
          if (out.length > 340000) {
            reject(new Error('Image is still too large after compression. Choose a smaller QR image.'));
            return;
          }
          resolve(out);
        } catch {
          reject(new Error('Failed to compress QR image.'));
        }
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = rawDataUrl;
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  initialUnlocked = false,
  premiumPrice,
  upiId = UPGRADE_UPI_ID,
  qrImageUrl = '',
  onPriceUpdated,
  onUpiUpdated,
  onQrUpdated,
  onOpenAuth,
  onToast
}) => {
  const [isUnlocked, setIsUnlocked] = useState(initialUnlocked);
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  const [section, setSection] = useState<'overview' | 'requests' | 'users' | 'plans'>('overview');
  const [plans, setPlans] = useState<PremiumPlan[]>(DEFAULT_PREMIUM_PLANS);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanDays, setNewPlanDays] = useState('30');
  const [newPlanPrice, setNewPlanPrice] = useState('49');
  const [isSavingPlans, setIsSavingPlans] = useState(false);
  const [requests, setRequests] = useState<UpgradeRequest[]>([]);
  const [reqFilter, setReqFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');

  // Analytics State
  const [adStats, setAdStats] = useState<UnityAdsAnalytics>({
    totalShown: 0,
    totalCompleted: 0,
    updatedAt: 0
  });

  // Pricing, UPI & QR State
  const [priceInput, setPriceInput] = useState(String(premiumPrice));
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [upiInput, setUpiInput] = useState(upiId || UPGRADE_UPI_ID);
  const [isSavingUpi, setIsSavingUpi] = useState(false);
  const [qrUrlInput, setQrUrlInput] = useState(
    qrImageUrl && !qrImageUrl.startsWith('data:') ? qrImageUrl : ''
  );
  const [isSavingQr, setIsSavingQr] = useState(false);

  // Change PIN State
  const [newPinInput, setNewPinInput] = useState('');
  const [isSavingPin, setIsSavingPin] = useState(false);

  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [needsAdminSignIn, setNeedsAdminSignIn] = useState(false);
  const [sessionNotice, setSessionNotice] = useState('');
  const [isResettingLock, setIsResettingLock] = useState(false);

  const isFirebaseAdmin = isAuthorizedAdminUser(currentUser);
  const activeUpi = (upiId || UPGRADE_UPI_ID).trim() || UPGRADE_UPI_ID;
  const activeQr = (qrImageUrl || '').trim();
  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const pendingCount = pendingRequests.length;
  const latestPending = pendingRequests[0] || null;
  const completionRate =
    adStats.totalShown > 0
      ? Math.min(100, Math.round((adStats.totalCompleted / adStats.totalShown) * 100))
      : 0;

  useEffect(() => {
    setPriceInput(String(premiumPrice));
  }, [premiumPrice]);

  useEffect(() => {
    setUpiInput(activeUpi);
  }, [activeUpi]);

  useEffect(() => {
    if (activeQr && !activeQr.startsWith('data:')) {
      setQrUrlInput(activeQr);
    } else if (!activeQr) {
      setQrUrlInput('');
    }
  }, [activeQr]);

  useEffect(() => {
    if (!isOpen) {
      setIsUnlocked(false);
      setPinInput('');
      setPinError('');
      setNewPinInput('');
      setSessionNotice('');
      setNeedsAdminSignIn(false);
      setPreviewImg(null);
      return;
    }
    setIsUnlocked(Boolean(initialUnlocked || isFirebaseAdmin));
    setSection('overview');
  }, [isOpen, initialUnlocked, isFirebaseAdmin]);

  useEffect(() => {
    if (!isOpen || (!isUnlocked && !isFirebaseAdmin)) return;

    const sessionId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let active = true;
    let unsubRequests: (() => void) | null = null;
    let unsubUsers: (() => void) | null = null;
    let unsubAnalytics: (() => void) | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

    setSessionNotice('');
    setNeedsAdminSignIn(!isFirebaseAdmin);

    unsubAnalytics = listenToUnityAdAnalytics((stats) => {
      if (active) setAdStats(stats);
    });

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
        () => {}
      );
    };

    const unsubPlans = listenToPremiumPlans((list) => {
      if (active && Array.isArray(list) && list.length > 0) {
        setPlans(list);
      }
    });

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
      if (unsubAnalytics) unsubAnalytics();
      unsubPlans();
      if (isFirebaseAdmin) {
        releaseAdminSessionLock(sessionId);
      }
    };
  }, [isOpen, isUnlocked, isFirebaseAdmin]);

  if (!isOpen) return null;

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    setPinError('');
    setIsVerifyingPin(true);
    try {
      const ok = await verifyAdminPassword(pinInput.trim());
      if (ok) {
        try {
          await claimAdminDeviceLock(currentUser);
        } catch {
          // do not block unlock if offline
        }
        setIsUnlocked(true);
        setPinInput('');
        onToast('Admin Panel unlocked!', 'success');
      } else {
        setPinError('Incorrect PIN/Password. Try again.');
      }
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const handleSaveNewPin = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    const clean = newPinInput.trim();
    if (clean.length < 4 || clean.length > 24) {
      onToast('PIN must be 4–24 characters.', 'error');
      return;
    }
    setIsSavingPin(true);
    try {
      await updateAdminPin(clean);
      setNewPinInput('');
      onToast('Admin PIN updated securely!', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not update PIN.', 'error');
    } finally {
      setIsSavingPin(false);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    const name = newPlanName.trim() || `${newPlanDays}-Day Pass`;
    const days = parseInt(newPlanDays, 10);
    const price = parseInt(newPlanPrice, 10);

    if (isNaN(days) || days < 1 || days > 3650) {
      onToast('Enter valid days (1 - 3650).', 'error');
      return;
    }
    if (isNaN(price) || price < 1 || price > 99999) {
      onToast('Enter valid price (₹1 - ₹99999).', 'error');
      return;
    }

    const newPlan: PremiumPlan = {
      id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      days,
      price
    };

    const updated = [...plans, newPlan];
    setIsSavingPlans(true);
    try {
      await savePremiumPlans(updated);
      setPlans(updated);
      setNewPlanName('');
      setNewPlanDays('30');
      setNewPlanPrice('49');
      onToast('Premium plan created & published!', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not save plans.', 'error');
    } finally {
      setIsSavingPlans(false);
    }
  };

  const handleDeletePlan = async (planId: string) => {
    sound.playClick();
    if (plans.length <= 1) {
      onToast('You must keep at least one active premium plan.', 'error');
      return;
    }
    const updated = plans.filter((p) => p.id !== planId);
    setIsSavingPlans(true);
    try {
      await savePremiumPlans(updated);
      setPlans(updated);
      onToast('Plan deleted successfully.', 'info');
    } catch (err: any) {
      onToast(err?.message || 'Could not delete plan.', 'error');
    } finally {
      setIsSavingPlans(false);
    }
  };

  const handleDecision = async (req: UpgradeRequest, decision: 'approved' | 'rejected') => {
    sound.playClick();
    setBusyUid(req.uid);
    try {
      await reviewUpgradeRequest(
        req.uid,
        decision,
        decision === 'rejected'
          ? 'UTR payment could not be verified. Please check & resubmit.'
          : undefined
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
    const isActive = isPremiumActiveNow(Boolean(u.isPremium || u.adFree), u.premiumExpiry);
    const nextState = !isActive;
    setBusyUid(u.uid);
    try {
      await setUserPremiumStatus(u.uid, nextState);
      onToast(
        nextState
          ? `${u.displayName} granted 30-day Ad-Free!`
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
      onToast(err?.message || 'Saved locally; sign in as admin to sync globally.', 'error');
    } finally {
      setIsSavingPrice(false);
    }
  };

  const handleSaveUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    const cleaned = upiInput.trim();
    if (!isValidUpiId(cleaned)) {
      onToast('Enter a valid UPI ID (e.g. 7340986216@fam).', 'error');
      return;
    }

    setIsSavingUpi(true);
    try {
      const saved = await updateLiveUpiId(cleaned, premiumPrice);
      onUpiUpdated(saved);
      onToast(`Live UPI ID synced: ${saved}`, 'success');
    } catch (err: any) {
      onUpiUpdated(cleaned);
      onToast(err?.message || 'Saved locally; sign in as admin to sync globally.', 'error');
    } finally {
      setIsSavingUpi(false);
    }
  };

  const handleQrFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please choose a valid QR image file.', 'error');
      return;
    }

    setIsSavingQr(true);
    try {
      const dataUrl = await compressQrFileToDataUrl(file);
      const saved = await updateLiveQrImage(dataUrl, premiumPrice, activeUpi);
      onQrUpdated?.(saved);
      setQrUrlInput('');
      onToast('QR Code image uploaded & synced globally!', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not upload QR image.', 'error');
    } finally {
      setIsSavingQr(false);
    }
  };

  const handleSaveQrUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    const cleaned = qrUrlInput.trim();
    if (!cleaned || !isValidQrImageSource(cleaned)) {
      onToast('Enter a valid image URL starting with https://', 'error');
      return;
    }

    setIsSavingQr(true);
    try {
      const saved = await updateLiveQrImage(cleaned, premiumPrice, activeUpi);
      onQrUpdated?.(saved);
      onToast('QR Code URL synced globally!', 'success');
    } catch (err: any) {
      onQrUpdated?.(cleaned);
      onToast(err?.message || 'Saved locally; sign in as admin to sync globally.', 'error');
    } finally {
      setIsSavingQr(false);
    }
  };

  const handleResetQr = async () => {
    sound.playClick();
    setIsSavingQr(true);
    try {
      await updateLiveQrImage('', premiumPrice, activeUpi);
      onQrUpdated?.('');
      setQrUrlInput('');
      onToast('Reset to auto-generated UPI QR code.', 'info');
    } catch (err: any) {
      onQrUpdated?.('');
      setQrUrlInput('');
      onToast(err?.message || 'Reset locally; sign in as admin to sync globally.', 'error');
    } finally {
      setIsSavingQr(false);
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

  const filteredRequests = requests.filter((req) =>
    reqFilter === 'all' ? true : req.status === reqFilter
  );

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.displayName || '').toLowerCase().includes(q) ||
      String(u.numericUid || '').includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-[99999] w-screen h-screen m-0 p-0 rounded-none overflow-y-auto"
      style={{
        backgroundColor: DARK.shell,
        color: DARK.text
      }}
    >
      <div
        className="w-full min-h-screen max-w-md mx-auto flex flex-col gap-3.5 px-5"
        style={{
          paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
          paddingBottom: 'max(2rem, env(safe-area-inset-bottom))'
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
              style={{
                background: 'linear-gradient(145deg, #2563eb, #0284c7)',
                borderBottom: '3px solid #1e3a8a'
              }}
            >
              <ShieldCheck size={22} strokeWidth={2.4} />
            </div>
            <div className="min-w-0">
              <h3 className="font-display font-bold text-lg leading-tight truncate" style={{ color: DARK.text }}>
                Admin Center
              </h3>
              <p className="text-[11px] font-medium truncate" style={{ color: DARK.muted }}>
                {`Live Control · ${currentUser?.email || 'Authorized Admin'}`}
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
            className="w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer flex-shrink-0 border"
            style={{
              backgroundColor: DARK.card,
              borderColor: DARK.border,
              color: DARK.text
            }}
          >
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>

          <>
            {/* Connection Banner */}
            {!needsAdminSignIn ? (
              <div
                className="px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'rgba(34, 197, 94, 0.12)',
                  borderColor: 'rgba(34, 197, 94, 0.45)',
                  color: '#4ade80'
                }}
              >
                <CheckCircle2 size={17} strokeWidth={2.4} className="flex-shrink-0" />
                <span className="truncate">Authorized Admin · Firebase Live Sync Active</span>
              </div>
            ) : (
              <div
                className="px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  borderColor: 'rgba(245, 158, 11, 0.45)',
                  color: '#fde68a'
                }}
              >
                <span className="font-medium leading-snug">
                  Sign in as <span className="font-mono font-bold">{ADMIN_EMAIL}</span> to sync globally.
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
                  backgroundColor: 'rgba(239, 68, 68, 0.12)',
                  borderColor: DARK.danger,
                  color: '#fca5a5'
                }}
              >
                {sessionNotice}
              </div>
            )}

            {/* Global Unity Ads Analytics Card (always visible at top) */}
            <div
              className="p-3.5 rounded-2xl border flex flex-col gap-2.5"
              style={{
                backgroundColor: DARK.card,
                borderColor: DARK.border
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 size={16} strokeWidth={2.4} style={{ color: '#60a5fa' }} />
                  <span className="font-display font-bold text-xs uppercase tracking-wider" style={{ color: DARK.text }}>
                    Global Unity Ads Analytics
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold" style={{ color: '#4ade80' }}>
                  {completionRate}% Complete
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div
                  className="p-3 rounded-xl border flex items-center gap-2.5"
                  style={{ backgroundColor: DARK.input, borderColor: DARK.border }}
                >
                  <PlayCircle size={20} strokeWidth={2.2} style={{ color: '#38bdf8' }} className="flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: DARK.muted }}>
                      Ads Shown
                    </div>
                    <div className="font-display font-bold text-lg leading-tight tabular-nums" style={{ color: DARK.text }}>
                      {adStats.totalShown.toLocaleString()}
                    </div>
                  </div>
                </div>

                <div
                  className="p-3 rounded-xl border flex items-center gap-2.5"
                  style={{ backgroundColor: DARK.input, borderColor: DARK.border }}
                >
                  <CheckCircle2 size={20} strokeWidth={2.2} style={{ color: '#4ade80' }} className="flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: DARK.muted }}>
                      Completed
                    </div>
                    <div className="font-display font-bold text-lg leading-tight tabular-nums" style={{ color: DARK.text }}>
                      {adStats.totalCompleted.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Segmented Tab Bar */}
            <div
              className="grid grid-cols-4 gap-1 p-1 rounded-2xl border"
              style={{
                backgroundColor: DARK.card,
                borderColor: DARK.border
              }}
            >
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSection('overview');
                }}
                className="h-9 px-1 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: section === 'overview' ? DARK.accent : 'transparent',
                  color: section === 'overview' ? '#ffffff' : DARK.muted
                }}
              >
                <IndianRupee size={13} strokeWidth={2.5} />
                <span className="truncate">Pay</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSection('requests');
                }}
                className="h-9 px-1 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer relative"
                style={{
                  backgroundColor: section === 'requests' ? DARK.accent : 'transparent',
                  color: section === 'requests' ? '#ffffff' : DARK.muted
                }}
              >
                <ShieldCheck size={13} strokeWidth={2.3} />
                <span className="truncate">Reqs</span>
                {pendingCount > 0 && (
                  <span
                    className="min-w-[16px] h-[16px] px-0.5 rounded-full text-[9px] font-bold flex items-center justify-center absolute -top-1 -right-1"
                    style={{
                      backgroundColor: section === 'requests' ? '#ffffff' : DARK.danger,
                      color: section === 'requests' ? DARK.danger : '#ffffff'
                    }}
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
                className="h-9 px-1 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: section === 'users' ? DARK.accent : 'transparent',
                  color: section === 'users' ? '#ffffff' : DARK.muted
                }}
              >
                <Users size={13} strokeWidth={2.3} />
                <span className="truncate">Users</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSection('plans');
                }}
                className="h-9 px-1 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: section === 'plans' ? DARK.accent : 'transparent',
                  color: section === 'plans' ? '#ffffff' : DARK.muted
                }}
              >
                <Crown size={13} strokeWidth={2.3} />
                <span className="truncate">Plans</span>
              </button>
            </div>

            {/* TAB: MANAGE PREMIUM PLANS */}
            {section === 'plans' && (
              <div className="flex flex-col gap-3">
                <form
                  onSubmit={handleCreatePlan}
                  className="p-4 rounded-2xl border flex flex-col gap-3"
                  style={{ backgroundColor: DARK.card, borderColor: DARK.border }}
                >
                  <div className="flex items-center gap-2">
                    <Crown size={17} strokeWidth={2.3} style={{ color: '#fbbf24' }} />
                    <span className="font-display font-bold text-sm" style={{ color: DARK.text }}>
                      Create New Premium Plan
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    <input
                      type="text"
                      value={newPlanName}
                      onChange={(e) => setNewPlanName(e.target.value)}
                      placeholder="Plan Name (e.g. 30-Day Pro Pass)"
                      className="w-full h-10 px-3 rounded-xl border text-xs outline-none focus:border-blue-500"
                      style={{ backgroundColor: DARK.input, borderColor: DARK.border, color: DARK.text }}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-wide block mb-1" style={{ color: DARK.muted }}>
                          Duration (Days)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={3650}
                          value={newPlanDays}
                          onChange={(e) => setNewPlanDays(e.target.value)}
                          placeholder="30"
                          required
                          className="w-full h-10 px-3 rounded-xl border text-xs font-mono font-bold outline-none focus:border-blue-500"
                          style={{ backgroundColor: DARK.input, borderColor: DARK.border, color: DARK.text }}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-wide block mb-1" style={{ color: DARK.muted }}>
                          Price (₹)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={99999}
                          value={newPlanPrice}
                          onChange={(e) => setNewPlanPrice(e.target.value)}
                          placeholder="49"
                          required
                          className="w-full h-10 px-3 rounded-xl border text-xs font-mono font-bold outline-none focus:border-blue-500"
                          style={{ backgroundColor: DARK.input, borderColor: DARK.border, color: DARK.text }}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingPlans}
                    className="w-full h-10 rounded-xl text-white font-display font-bold text-xs cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: '#2563eb' }}
                  >
                    {isSavingPlans ? 'Publishing...' : 'Create / Publish Plan'}
                  </button>
                </form>

                {/* Existing Plans List */}
                <div className="flex flex-col gap-2.5">
                  <div className="font-display font-bold text-xs uppercase tracking-wider px-1" style={{ color: DARK.muted }}>
                    Active Plans ({plans.length})
                  </div>
                  {plans.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-2xl border flex items-center justify-between gap-3"
                      style={{ backgroundColor: DARK.card, borderColor: DARK.border }}
                    >
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm truncate" style={{ color: DARK.text }}>
                          {p.name}
                        </div>
                        <div className="text-xs font-medium mt-0.5" style={{ color: DARK.muted }}>
                          <span className="font-mono font-bold" style={{ color: '#60a5fa' }}>₹{p.price}</span>
                          {' · '}
                          <span className="font-bold">{p.days} Days</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isSavingPlans || plans.length <= 1}
                        onClick={() => handleDeletePlan(p.id)}
                        className="h-8 px-3 rounded-xl text-white font-display font-bold text-xs cursor-pointer disabled:opacity-40 flex-shrink-0"
                        style={{ backgroundColor: DARK.danger }}
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: PAY, UPI, QR UPLOAD & SECURITY */}
            {section === 'overview' && (
              <div className="flex flex-col gap-3">
                {/* Global QR Code Upload / URL Sync Card */}
                <div
                  className="p-4 rounded-2xl border flex flex-col gap-3"
                  style={{ backgroundColor: DARK.card, borderColor: DARK.border }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <QrCode size={17} strokeWidth={2.3} style={{ color: '#60a5fa' }} />
                      <span className="font-display font-bold text-sm" style={{ color: DARK.text }}>
                        Global Payment QR Code
                      </span>
                    </div>
                    {activeQr && (
                      <button
                        type="button"
                        disabled={isSavingQr}
                        onClick={handleResetQr}
                        className="text-[11px] font-display font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        style={{ color: '#fca5a5' }}
                      >
                        <RotateCcw size={12} strokeWidth={2.5} />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div
                      className="w-20 h-20 rounded-xl bg-white border flex items-center justify-center overflow-hidden flex-shrink-0 p-1"
                      style={{ borderColor: DARK.border }}
                    >
                      {activeQr ? (
                        <img
                          src={activeQr}
                          alt="Active Payment QR"
                          className="w-full h-full object-contain rounded"
                        />
                      ) : (
                        <div className="text-[10px] font-bold text-center text-slate-600 leading-tight px-1">
                          Auto UPI QR Active
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-2">
                      <label
                        className="h-9 px-3 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer text-white"
                        style={{
                          backgroundColor: isSavingQr ? '#475569' : '#2563eb'
                        }}
                      >
                        <Upload size={14} strokeWidth={2.5} />
                        <span>{isSavingQr ? 'Syncing...' : 'Upload QR Image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isSavingQr}
                          onChange={handleQrFileUpload}
                          className="hidden"
                        />
                      </label>
                      <div className="text-[10px] leading-snug" style={{ color: DARK.muted }}>
                        Synced live to every player&apos;s Upgrade screen.
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleSaveQrUrl} className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <Link2
                        size={14}
                        strokeWidth={2.3}
                        className="absolute left-3 top-1/2 -translate-y-1/2"
                        style={{ color: DARK.muted }}
                      />
                      <input
                        type="url"
                        value={qrUrlInput}
                        onChange={(e) => setQrUrlInput(e.target.value)}
                        placeholder="Or paste QR image URL (https://...)"
                        className="w-full h-9 pl-8 pr-3 rounded-xl border text-xs outline-none focus:border-blue-500"
                        style={{
                          backgroundColor: DARK.input,
                          borderColor: DARK.border,
                          color: DARK.text
                        }}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingQr || !qrUrlInput.trim()}
                      className="h-9 px-3 rounded-xl text-white font-display font-bold text-xs cursor-pointer disabled:opacity-50 flex-shrink-0"
                      style={{ backgroundColor: '#0284c7' }}
                    >
                      Save URL
                    </button>
                  </form>
                </div>

                {/* Global UPI ID Input Card */}
                <form
                  onSubmit={handleSaveUpi}
                  className="p-4 rounded-2xl border flex flex-col gap-2.5"
                  style={{ backgroundColor: DARK.card, borderColor: DARK.border }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Send size={16} strokeWidth={2.3} style={{ color: '#60a5fa' }} />
                      <span className="font-display font-bold text-sm" style={{ color: DARK.text }}>
                        Global UPI ID
                      </span>
                    </div>
                    <span className="text-[10px] font-mono truncate max-w-[140px]" style={{ color: DARK.muted }}>
                      {activeUpi}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={upiInput}
                      onChange={(e) => setUpiInput(e.target.value.replace(/\s+/g, ''))}
                      placeholder="7340986216@fam"
                      autoCapitalize="none"
                      autoCorrect="off"
                      required
                      className="flex-1 min-w-0 h-10 px-3 rounded-xl border text-xs font-mono font-bold outline-none focus:border-blue-500"
                      style={{
                        backgroundColor: DARK.input,
                        borderColor: DARK.border,
                        color: DARK.text
                      }}
                    />
                    <button
                      type="submit"
                      disabled={isSavingUpi}
                      className="h-10 px-4 rounded-xl text-white font-display font-bold text-xs flex-shrink-0 cursor-pointer disabled:opacity-60"
                      style={{ backgroundColor: '#2563eb' }}
                    >
                      {isSavingUpi ? 'Saving...' : 'Update UPI'}
                    </button>
                  </div>
                </form>

                {/* Premium / Ad-Free Price Card */}
                <form
                  onSubmit={handleSavePrice}
                  className="p-4 rounded-2xl border flex flex-col gap-2.5"
                  style={{ backgroundColor: DARK.card, borderColor: DARK.border }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Gift size={16} strokeWidth={2.3} style={{ color: '#fbbf24' }} />
                      <span className="font-display font-bold text-sm" style={{ color: DARK.text }}>
                        Premium / Ad-Free Price
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-bold" style={{ color: DARK.muted }}>
                      Live: ₹{premiumPrice}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <span
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold pointer-events-none"
                        style={{ color: DARK.text }}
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
                        className="w-full h-10 pl-7 pr-3 rounded-xl border text-sm font-mono font-bold outline-none focus:border-blue-500"
                        style={{
                          backgroundColor: DARK.input,
                          borderColor: DARK.border,
                          color: DARK.text
                        }}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSavingPrice}
                      className="h-10 px-4 rounded-xl text-white font-display font-bold text-xs flex-shrink-0 cursor-pointer disabled:opacity-60"
                      style={{ backgroundColor: '#2563eb' }}
                    >
                      {isSavingPrice ? 'Saving...' : 'Update Price'}
                    </button>
                  </div>
                </form>

                {/* Latest Pending Request Quick Review */}
                <div
                  className="p-4 rounded-2xl border flex flex-col gap-2.5"
                  style={{ backgroundColor: DARK.card, borderColor: DARK.border }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users size={16} strokeWidth={2.3} style={{ color: '#60a5fa' }} />
                      <span className="font-display font-bold text-sm" style={{ color: DARK.text }}>
                        Pending Requests ({pendingCount})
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
                        className="text-[11px] font-display font-bold cursor-pointer"
                        style={{ color: '#60a5fa' }}
                      >
                        View all
                      </button>
                    )}
                  </div>

                  {latestPending ? (
                    <div className="flex flex-col gap-2.5">
                      <div className="text-xs font-medium break-words" style={{ color: DARK.text }}>
                        <span className="font-bold">{latestPending.displayName}</span>
                        {' · '}UTR:{' '}
                        <span className="font-mono font-bold">{latestPending.utrNumber}</span>
                        {' · '}
                        <span className="font-bold" style={{ color: '#60a5fa' }}>
                          ₹{latestPending.amount || premiumPrice}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={busyUid === latestPending.uid}
                          onClick={() => handleDecision(latestPending, 'approved')}
                          className="h-9 px-4 rounded-xl text-white font-display font-bold text-xs cursor-pointer disabled:opacity-50"
                          style={{ backgroundColor: DARK.success }}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === latestPending.uid}
                          onClick={() => handleDecision(latestPending, 'rejected')}
                          className="h-9 px-4 rounded-xl text-white font-display font-bold text-xs cursor-pointer disabled:opacity-50"
                          style={{ backgroundColor: DARK.danger }}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs font-medium" style={{ color: DARK.muted }}>
                      No pending upgrade requests right now.
                    </div>
                  )}
                </div>

                {/* Change Admin PIN */}
                <form
                  onSubmit={handleSaveNewPin}
                  className="p-3.5 rounded-2xl border flex items-center gap-2"
                  style={{ backgroundColor: DARK.card, borderColor: DARK.border }}
                >
                  <KeyRound size={15} strokeWidth={2.3} style={{ color: DARK.muted }} className="flex-shrink-0" />
                  <input
                    type="password"
                    value={newPinInput}
                    onChange={(e) => setNewPinInput(e.target.value)}
                    placeholder="New Admin PIN (min 4 chars)"
                    autoComplete="new-password"
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl border text-xs font-mono outline-none focus:border-blue-500"
                    style={{
                      backgroundColor: DARK.input,
                      borderColor: DARK.border,
                      color: DARK.text
                    }}
                  />
                  <button
                    type="submit"
                    disabled={isSavingPin || newPinInput.trim().length < 4}
                    className="h-9 px-3 rounded-xl text-white font-display font-bold text-xs flex-shrink-0 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: '#334155' }}
                  >
                    {isSavingPin ? '...' : 'Set PIN'}
                  </button>
                </form>
              </div>
            )}

            {/* TAB: PAYMENT REQUESTS */}
            {section === 'requests' && (
              <div className="flex flex-col gap-3">
                <div
                  className="grid grid-cols-4 gap-1 p-1 rounded-2xl border"
                  style={{ backgroundColor: DARK.card, borderColor: DARK.border }}
                >
                  {(['pending', 'approved', 'rejected', 'all'] as const).map((tab) => {
                    const count =
                      tab === 'all'
                        ? requests.length
                        : requests.filter((r) => r.status === tab).length;
                    const active = reqFilter === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setReqFilter(tab);
                        }}
                        className="h-8 rounded-xl font-display font-bold text-[10px] capitalize cursor-pointer"
                        style={{
                          backgroundColor: active ? DARK.accent : 'transparent',
                          color: active ? '#ffffff' : DARK.muted
                        }}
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
                      backgroundColor: DARK.card,
                      borderColor: DARK.border,
                      color: DARK.muted
                    }}
                  >
                    No {reqFilter === 'all' ? '' : reqFilter} upgrade requests found.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {filteredRequests.map((req) => (
                      <div
                        key={req.uid}
                        className="p-3.5 rounded-2xl border flex flex-col gap-2.5"
                        style={{ backgroundColor: DARK.card, borderColor: DARK.border }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm truncate" style={{ color: DARK.text }}>
                              {req.displayName} {req.numericUid ? `#${req.numericUid}` : ''}
                            </div>
                            <div className="text-[11px] font-mono truncate" style={{ color: DARK.muted }}>
                              {req.email || req.uid}
                            </div>
                          </div>
                          <span
                            className="text-[10px] font-display font-bold uppercase px-2 py-0.5 rounded-lg flex-shrink-0"
                            style={{
                              backgroundColor:
                                req.status === 'approved'
                                  ? isPremiumActiveNow(true, req.premiumExpiry)
                                    ? 'rgba(34, 197, 94, 0.18)'
                                    : 'rgba(148, 163, 184, 0.2)'
                                  : req.status === 'rejected'
                                  ? 'rgba(239, 68, 68, 0.18)'
                                  : 'rgba(245, 158, 11, 0.18)',
                              color:
                                req.status === 'approved'
                                  ? isPremiumActiveNow(true, req.premiumExpiry)
                                    ? '#4ade80'
                                    : '#cbd5e1'
                                  : req.status === 'rejected'
                                  ? '#f87171'
                                  : '#fbbf24'
                            }}
                          >
                            {req.status === 'approved'
                              ? isPremiumActiveNow(true, req.premiumExpiry)
                                ? `${getPremiumRemainingDays(req.premiumExpiry)}d left`
                                : 'expired'
                              : req.status}
                          </span>
                        </div>

                        <div
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs"
                          style={{ backgroundColor: DARK.input, borderColor: DARK.border }}
                        >
                          <span className="font-mono font-bold truncate" style={{ color: DARK.text }}>
                            UTR: {req.utrNumber}
                          </span>
                          <span className="font-display font-bold flex-shrink-0" style={{ color: '#60a5fa' }}>
                            ₹{req.amount || premiumPrice}
                          </span>
                        </div>

                        {req.screenshotDataUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewImg(req.screenshotDataUrl || null)}
                            className="h-9 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-display font-bold cursor-pointer"
                            style={{
                              backgroundColor: DARK.input,
                              borderColor: DARK.border,
                              color: DARK.text
                            }}
                          >
                            <ImageIcon size={14} strokeWidth={2.5} style={{ color: '#60a5fa' }} />
                            <span>View Payment Screenshot</span>
                          </button>
                        )}

                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={busyUid === req.uid || req.status === 'approved'}
                            onClick={() => handleDecision(req, 'approved')}
                            className="flex-1 h-9 rounded-xl text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            style={{ backgroundColor: DARK.success }}
                          >
                            <Check size={14} strokeWidth={2.8} />
                            <span>{req.status === 'approved' ? 'Approved' : 'Approve'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyUid === req.uid || req.status === 'rejected'}
                            onClick={() => handleDecision(req, 'rejected')}
                            className="flex-1 h-9 rounded-xl text-white font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            style={{ backgroundColor: DARK.danger }}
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

            {/* TAB: REGISTERED USERS */}
            {section === 'users' && (
              <div className="flex flex-col gap-3">
                <div className="relative">
                  <Search
                    size={16}
                    strokeWidth={2.5}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: DARK.muted }}
                  />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search player name or #UID"
                    className="w-full h-11 pl-10 pr-4 rounded-2xl border text-xs font-bold outline-none focus:border-blue-500"
                    style={{
                      backgroundColor: DARK.card,
                      borderColor: DARK.border,
                      color: DARK.text
                    }}
                  />
                </div>

                {filteredUsers.length === 0 ? (
                  <div
                    className="py-8 text-center text-xs font-semibold rounded-2xl border"
                    style={{
                      backgroundColor: DARK.card,
                      borderColor: DARK.border,
                      color: DARK.muted
                    }}
                  >
                    No registered users found.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {filteredUsers.map((u) => {
                      const active = isPremiumActiveNow(Boolean(u.isPremium || u.adFree), u.premiumExpiry);
                      const daysLeft = active ? getPremiumRemainingDays(u.premiumExpiry) : 0;
                      return (
                        <div
                          key={u.uid}
                          className="p-3 rounded-2xl border flex items-center justify-between gap-2"
                          style={{
                            backgroundColor: DARK.card,
                            borderColor: active ? DARK.success : DARK.border
                          }}
                        >
                          <div className="min-w-0">
                            <div
                              className="font-display font-bold text-sm truncate flex items-center gap-1.5"
                              style={{ color: DARK.text }}
                            >
                              <span className="truncate">{u.displayName}</span>
                              {active && <Crown size={13} style={{ color: DARK.amber }} className="flex-shrink-0" />}
                            </div>
                            <div className="text-[11px] font-mono" style={{ color: DARK.muted }}>
                              #{u.numericUid || '-'} · LVL {u.level || 1}{active ? ` · ${daysLeft}d left` : ''}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={busyUid === u.uid}
                            onClick={() => handleToggleUserPremium(u)}
                            className="h-9 px-3 rounded-xl font-display font-bold text-[11px] flex-shrink-0 cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor: active ? 'rgba(239, 68, 68, 0.2)' : DARK.success,
                              color: active ? '#fca5a5' : '#ffffff'
                            }}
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

            {/* Footer Status */}
            <div
              className="px-3.5 py-2.5 rounded-2xl border flex items-center gap-2 text-xs font-medium"
              style={{
                backgroundColor: DARK.card,
                borderColor: DARK.border,
                color: DARK.muted
              }}
            >
              <Database size={14} strokeWidth={2.2} className="flex-shrink-0" />
              <span className="truncate">
                Live Sync · {pendingCount} Pending · {needsAdminSignIn ? 'Sign In Required' : 'Connected'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 px-1 -mt-1">
              <span className="text-[11px] font-medium" style={{ color: DARK.muted }}>
                Protected Admin Session
              </span>
              <button
                type="button"
                disabled={isResettingLock}
                onClick={handleResetDeviceLock}
                className="text-[10px] font-display font-bold cursor-pointer underline-offset-2 hover:underline"
                style={{ color: DARK.muted }}
              >
                {isResettingLock ? 'Resetting...' : 'Reset Device Lock'}
              </button>
            </div>
          </>
      </div>

      {/* Screenshot Zoom Preview */}
      {previewImg && (
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.85)' }}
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
