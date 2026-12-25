import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { UpgradeRequest, UserProfile } from '../types/game';
import {
  buildUpiPaymentUrl,
  DEFAULT_PREMIUM_PLANS,
  getPremiumRemainingDays,
  isPremiumActiveNow,
  listenToPremiumPlans,
  PremiumPlan,
  submitUpgradeRequest,
  UPGRADE_UPI_ID
} from '../services/firebase';
import { unityAdsService } from '../services/unityAds';
import { sound } from '../services/sound';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  Upload,
  X
} from 'lucide-react';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  isLoggedIn: boolean;
  premiumPrice: number;
  upiId?: string;
  qrImageUrl?: string;
  upgradeRequest: UpgradeRequest | null;
  onOpenAuth: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  isOpen,
  onClose,
  profile,
  isLoggedIn,
  premiumPrice,
  upiId = UPGRADE_UPI_ID,
  qrImageUrl = '',
  upgradeRequest,
  onOpenAuth,
  onToast
}) => {
  const [plans, setPlans] = useState<PremiumPlan[]>(DEFAULT_PREMIUM_PLANS);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('plan_30');
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [customQrFailed, setCustomQrFailed] = useState(false);

  useEffect(() => {
    const unsub = listenToPremiumPlans((list) => {
      if (Array.isArray(list) && list.length > 0) {
        setPlans(list);
        if (!list.some((p) => p.id === selectedPlanId)) {
          setSelectedPlanId(list[0].id);
        }
      }
    });
    return () => unsub();
  }, [selectedPlanId]);

  const activePlan = plans.find((p) => p.id === selectedPlanId) || plans[0] || {
    id: 'plan_30',
    name: '30-Day Pro Pass',
    days: 30,
    price: premiumPrice
  };

  const activePrice = Number(activePlan.price || premiumPrice);
  const activeUpiId = (upiId || UPGRADE_UPI_ID).trim() || UPGRADE_UPI_ID;
  const activeCustomQr = (qrImageUrl || '').trim();
  const upiPaymentUrl = buildUpiPaymentUrl(activePrice, activeUpiId);

  useEffect(() => {
    setCustomQrFailed(false);
  }, [activeCustomQr]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(upiPaymentUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#111827',
        light: '#ffffff'
      }
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, upiPaymentUrl]);

  if (!isOpen) return null;

  const isPremiumActive =
    isPremiumActiveNow(Boolean(profile.isPremium || profile.adFree), profile.premiumExpiry) ||
    isPremiumActiveNow(upgradeRequest?.status === 'approved', upgradeRequest?.premiumExpiry);
  const activeExpiry = isPremiumActiveNow(Boolean(profile.isPremium || profile.adFree), profile.premiumExpiry)
    ? profile.premiumExpiry
    : upgradeRequest?.premiumExpiry;
  const remainingDays = isPremiumActive ? getPremiumRemainingDays(activeExpiry) : 0;
  const isExpiredPass = !isPremiumActive && upgradeRequest?.status === 'approved';
  const isPending = !isPremiumActive && upgradeRequest?.status === 'pending';
  const isRejected = !isPremiumActive && upgradeRequest?.status === 'rejected';

  const handleCopyUpi = async () => {
    sound.playClick();
    try {
      await navigator.clipboard.writeText(activeUpiId);
      setCopiedUpi(true);
      onToast('UPI ID copied!', 'success');
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      onToast(`UPI ID: ${activeUpiId}`, 'info');
    }
  };

  const handleLaunchUpi = () => {
    sound.playClick();
    const launched = unityAdsService.launchUpiPayment(upiPaymentUrl);
    if (!launched) {
      onToast(`Open your UPI app & pay ₹${activePrice} to ${activeUpiId}`, 'info');
    }
  };

  const handleScreenshotSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('Please choose an image screenshot.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        let width = img.width;
        let height = img.height;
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
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setScreenshotDataUrl(canvas.toDataURL('image/jpeg', 0.7));
          setScreenshotName(file.name);
        }
      };
      img.onerror = () => onToast('Could not read screenshot.', 'error');
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    sound.playClick();
    if (!isLoggedIn) {
      onOpenAuth();
      return;
    }

    const cleanUtr = utrNumber.trim().replace(/\s+/g, '');
    if (cleanUtr.length < 6) {
      onToast('Enter a valid UTR / Transaction ID (min 6 chars).', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitUpgradeRequest({
        utrNumber: cleanUtr,
        amount: activePrice,
        upiId: activeUpiId,
        screenshotDataUrl,
        profile
      });
      setUtrNumber('');
      setScreenshotDataUrl(null);
      setScreenshotName('');
      onToast('Payment proof submitted for verification!', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not submit request.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[99999] w-screen h-screen m-0 p-0 rounded-none overflow-y-auto flex flex-col"
      style={{
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-main)'
      }}
    >
      <div
        className="w-full max-w-md mx-auto flex flex-col gap-4 px-5 flex-1"
        style={{
          paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
          paddingBottom: 'max(2.5rem, env(safe-area-inset-bottom))'
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
              style={{
                background: 'linear-gradient(135deg, #f59e0b, #ea580c)',
                boxShadow: '0 4px 0 #b45309'
              }}
            >
              <Crown size={22} strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg leading-tight" style={{ color: 'var(--text-main)' }}>
                Upgrade Ad-Free
              </h3>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                {activePlan.name} · ₹{activePrice}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="Close Upgrade"
            className="w-10 h-10 rounded-2xl flex items-center justify-center cursor-pointer flex-shrink-0 border"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>

        {/* Status States */}
        {isPremiumActive ? (
          <div
            className="p-6 rounded-3xl border-2 flex flex-col items-center text-center gap-3 my-auto"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--success)'
            }}
          >
            <CheckCircle2 size={46} strokeWidth={2.3} className="text-emerald-500" />
            <div className="font-display font-bold text-xl" style={{ color: 'var(--text-main)' }}>
              Ad-Free Pass Active!
            </div>
            <div
              className="text-xs font-display font-bold px-4 py-1.5 rounded-xl"
              style={{ backgroundColor: 'rgba(34, 197, 94, 0.14)', color: '#16a34a' }}
            >
              {remainingDays} day{remainingDays === 1 ? '' : 's'} remaining
            </div>
            <p className="text-xs font-medium leading-relaxed max-w-xs" style={{ color: 'var(--text-muted)' }}>
              Your account is verified. Ads are disabled in online and offline matches.
            </p>
          </div>
        ) : !isLoggedIn ? (
          <div
            className="p-6 rounded-3xl border-2 flex flex-col items-center text-center gap-3.5 my-auto"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)'
            }}
          >
            <Lock size={38} strokeWidth={2.3} style={{ color: 'var(--accent-primary)' }} />
            <div>
              <div className="font-display font-bold text-lg" style={{ color: 'var(--text-main)' }}>
                Sign In Required to Upgrade
              </div>
              <p className="text-xs font-medium mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Sign in with your XO Arena account so your ad-free pass stays linked across devices.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
                onOpenAuth();
              }}
              className="w-full h-12 rounded-2xl btn-3d text-white font-display font-bold text-sm cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Sign In / Create Account
            </button>
          </div>
        ) : isPending ? (
          <div
            className="p-6 rounded-3xl border-2 flex flex-col items-center text-center gap-3 my-auto"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: '#f59e0b'
            }}
          >
            <Clock size={42} strokeWidth={2.3} className="text-amber-500" />
            <div className="font-display font-bold text-lg" style={{ color: 'var(--text-main)' }}>
              Verification Pending
            </div>
            <p className="text-xs font-medium leading-relaxed max-w-xs" style={{ color: 'var(--text-muted)' }}>
              UTR <span className="font-mono font-bold">{upgradeRequest?.utrNumber}</span> has been submitted.
              As soon as the admin approves your payment, ads will stop automatically.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {isExpiredPass && (
              <div
                className="p-3.5 rounded-2xl border-2 flex items-start gap-2.5 text-left"
                style={{
                  backgroundColor: 'rgba(245,158,11,0.08)',
                  borderColor: '#f59e0b'
                }}
              >
                <Clock size={18} strokeWidth={2.5} className="text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-xs text-amber-500">
                    Pass Expired
                  </div>
                  <div className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Your previous Ad-Free pass has expired. Choose a plan below to renew.
                  </div>
                </div>
              </div>
            )}

            {isRejected && (
              <div
                className="p-3.5 rounded-2xl border-2 flex items-start gap-2.5 text-left"
                style={{
                  backgroundColor: 'rgba(244,63,94,0.08)',
                  borderColor: 'var(--danger)'
                }}
              >
                <AlertCircle size={18} strokeWidth={2.5} className="text-rose-500 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-xs text-rose-500">
                    Previous Request Rejected
                  </div>
                  <div className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {upgradeRequest?.rejectionReason || 'Payment details could not be verified. Please resubmit with clear UTR.'}
                  </div>
                </div>
              </div>
            )}

            {/* Dynamic Custom Premium Plans Selector */}
            <div className="flex flex-col gap-2">
              <div className="font-display font-bold text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Step 1 · Select Premium Plan
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {plans.map((p) => {
                  const isSelected = p.id === selectedPlanId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setSelectedPlanId(p.id);
                      }}
                      className="p-3 rounded-2xl border-2 flex flex-col items-center text-center gap-1 cursor-pointer transition-all"
                      style={{
                        backgroundColor: isSelected ? 'var(--bg-surface-elevated)' : 'var(--bg-card)',
                        borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        boxShadow: isSelected ? 'var(--accent-glow)' : 'none'
                      }}
                    >
                      <div className="font-display font-bold text-sm truncate w-full" style={{ color: 'var(--text-main)' }}>
                        {p.name}
                      </div>
                      <div className="font-mono font-bold text-base" style={{ color: 'var(--accent-primary)' }}>
                        ₹{p.price}
                      </div>
                      <div className="text-[10px] font-medium" style={{ color: 'var(--text-muted)' }}>
                        {p.days} Days Ad-Free
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: QR & UPI Pay */}
            <div
              className="p-4 rounded-3xl border-2 flex flex-col items-center gap-3"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              <div className="w-full flex items-center justify-between">
                <span className="font-display font-bold text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Step 2 · Scan & Pay ₹{activePrice}
                </span>
                <span className="font-display font-bold text-xs" style={{ color: 'var(--accent-primary)' }}>
                  {activePlan.days} Days Access
                </span>
              </div>

              <button
                type="button"
                onClick={handleLaunchUpi}
                className="p-2.5 rounded-2xl bg-white border-2 shadow-sm cursor-pointer active:scale-95 transition-transform flex flex-col items-center justify-center"
                style={{ borderColor: 'var(--border-subtle)' }}
                aria-label={`Tap to pay ₹${activePrice} via UPI`}
              >
                {activeCustomQr && !customQrFailed ? (
                  <img
                    src={activeCustomQr}
                    alt={`Payment QR for ${activeUpiId}`}
                    onError={() => setCustomQrFailed(true)}
                    className="w-40 h-40 object-contain rounded-lg"
                  />
                ) : qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`UPI QR for ${activeUpiId}`}
                    className="w-40 h-40 object-contain rounded-lg"
                  />
                ) : (
                  <div className="w-40 h-40 flex items-center justify-center text-xs font-bold text-slate-400">
                    Generating QR...
                  </div>
                )}
              </button>

              <div className="w-full flex items-center justify-between gap-2 px-3 h-10 rounded-xl border" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
                <span className="text-xs font-mono font-bold truncate" style={{ color: 'var(--text-main)' }}>
                  {activeUpiId}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="text-xs font-display font-bold flex items-center gap-1 cursor-pointer flex-shrink-0"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  {copiedUpi ? <Check size={14} strokeWidth={2.8} /> : <Copy size={14} strokeWidth={2.5} />}
                  <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleLaunchUpi}
                className="w-full h-11 rounded-2xl btn-3d text-white font-display font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #f59e0b, #ea580c)',
                  ['--btn-ledge' as any]: '#b45309'
                }}
              >
                <ExternalLink size={15} strokeWidth={2.6} />
                <span>Pay ₹{activePrice} via UPI App</span>
              </button>
            </div>

            {/* Step 3: Submit UTR & Screenshot */}
            <form onSubmit={handleSubmitProof} className="flex flex-col gap-3">
              <div className="font-display font-bold text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Step 3 · Submit Payment Proof
              </div>

              <input
                type="text"
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value)}
                placeholder="Enter 12-digit UTR / Ref Number"
                maxLength={32}
                required
                className="w-full h-12 px-4 rounded-2xl border-2 text-sm font-mono font-bold outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-main)'
                }}
              />

              <label
                className="w-full h-11 px-4 rounded-2xl border-2 border-dashed flex items-center justify-between gap-2 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: screenshotDataUrl ? 'var(--success)' : 'var(--border-subtle)',
                  color: 'var(--text-main)'
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {screenshotDataUrl ? (
                    <ImageIcon size={17} strokeWidth={2.5} className="text-emerald-500 flex-shrink-0" />
                  ) : (
                    <Upload size={17} strokeWidth={2.5} style={{ color: 'var(--accent-primary)' }} className="flex-shrink-0" />
                  )}
                  <span className="text-xs font-semibold truncate">
                    {screenshotDataUrl ? screenshotName || 'Screenshot attached' : 'Attach Payment Screenshot (Optional)'}
                  </span>
                </div>
                <span className="text-[11px] font-display font-bold flex-shrink-0" style={{ color: 'var(--accent-primary)' }}>
                  {screenshotDataUrl ? 'Change' : 'Upload'}
                </span>
                <input type="file" accept="image/*" onChange={handleScreenshotSelect} className="hidden" />
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-12 rounded-2xl btn-3d text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Check size={17} strokeWidth={2.8} />
                <span>{isSubmitting ? 'Submitting...' : 'Submit for Activation'}</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
