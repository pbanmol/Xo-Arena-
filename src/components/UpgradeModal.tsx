import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { UpgradeRequest, UserProfile } from '../types/game';
import {
  buildUpiPaymentUrl,
  getPremiumRemainingDays,
  isPremiumActiveNow,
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
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [customQrFailed, setCustomQrFailed] = useState(false);

  const activeUpiId = (upiId || UPGRADE_UPI_ID).trim() || UPGRADE_UPI_ID;
  const activeCustomQr = (qrImageUrl || '').trim();
  const upiPaymentUrl = buildUpiPaymentUrl(premiumPrice, activeUpiId);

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
      onToast(`Open your UPI app & pay ₹${premiumPrice} to ${activeUpiId}`, 'info');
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
        amount: premiumPrice,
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}>
      <div
        className="card-3d w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-[30px] sm:rounded-[30px] p-5 flex flex-col gap-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-white flex-shrink-0"
              style={{
                background: 'linear-gradient(135deg, #f59e0b, #ea580c)',
                boxShadow: '0 4px 0 #b45309'
              }}
            >
              <Crown size={20} strokeWidth={2.5} />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg leading-tight" style={{ color: 'var(--text-main)' }}>
                Upgrade Ad-Free
              </h3>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                Zero ads for 30 days · ₹{premiumPrice}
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
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer flex-shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-muted)' }}
          >
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>

        {/* Status States */}
        {isPremiumActive ? (
          <div
            className="p-5 rounded-2xl border-2 flex flex-col items-center text-center gap-2"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--success)'
            }}
          >
            <CheckCircle2 size={40} strokeWidth={2.3} className="text-emerald-500" />
            <div className="font-display font-bold text-lg" style={{ color: 'var(--text-main)' }}>
              Ad-Free Pass Active!
            </div>
            <div
              className="text-xs font-display font-bold px-3 py-1 rounded-xl"
              style={{ backgroundColor: 'rgba(34, 197, 94, 0.14)', color: '#16a34a' }}
            >
              {remainingDays} day{remainingDays === 1 ? '' : 's'} remaining
            </div>
            <p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Your account is verified. Ads are disabled in online and offline matches for 30 days from approval.
            </p>
          </div>
        ) : !isLoggedIn ? (
          <div
            className="p-5 rounded-2xl border-2 flex flex-col items-center text-center gap-3"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-subtle)'
            }}
          >
            <Lock size={34} strokeWidth={2.3} style={{ color: 'var(--accent-primary)' }} />
            <div>
              <div className="font-display font-bold text-base" style={{ color: 'var(--text-main)' }}>
                Sign In Required to Upgrade
              </div>
              <p className="text-xs font-medium mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Sign in with your XO Arena account so your 30-day Ad-Free pass stays linked across devices.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
                onOpenAuth();
              }}
              className="w-full h-11 rounded-2xl btn-3d text-white font-display font-bold text-sm cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              Sign In / Create Account
            </button>
          </div>
        ) : isPending ? (
          <div
            className="p-5 rounded-2xl border-2 flex flex-col items-center text-center gap-2.5"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: '#f59e0b'
            }}
          >
            <Clock size={38} strokeWidth={2.3} className="text-amber-500" />
            <div className="font-display font-bold text-base" style={{ color: 'var(--text-main)' }}>
              Verification Pending
            </div>
            <p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              UTR <span className="font-mono font-bold">{upgradeRequest?.utrNumber}</span> has been submitted.
              As soon as the admin approves your payment, ads stop automatically.
            </p>
          </div>
        ) : (
          <>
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
                    30-Day Pass Expired
                  </div>
                  <div className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Your previous Ad-Free pass has expired. Submit a new payment below to renew for another 30 days.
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

            {/* Step 1: Live Generated FamPay QR & Instant UPI Pay */}
            <div
              className="p-4 rounded-2xl border-2 flex flex-col items-center gap-3"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              <div className="w-full flex items-center justify-between">
                <span className="font-display font-bold text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Step 1 · Scan or Tap QR
                </span>
                <span className="font-display font-bold text-sm" style={{ color: 'var(--accent-primary)' }}>
                  ₹{premiumPrice}
                </span>
              </div>

              <button
                type="button"
                onClick={handleLaunchUpi}
                className="p-2.5 rounded-2xl bg-white border-2 shadow-sm cursor-pointer active:scale-95 transition-transform flex flex-col items-center justify-center"
                style={{ borderColor: 'var(--border-subtle)' }}
                aria-label={`Tap to pay ₹${premiumPrice} via FamPay UPI`}
              >
                {activeCustomQr && !customQrFailed ? (
                  <img
                    src={activeCustomQr}
                    alt={`Payment QR for ${activeUpiId}`}
                    onError={() => setCustomQrFailed(true)}
                    className="w-44 h-44 object-contain rounded-lg"
                  />
                ) : qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`UPI QR for ${activeUpiId}`}
                    className="w-44 h-44 object-contain rounded-lg"
                  />
                ) : (
                  <div className="w-44 h-44 flex items-center justify-center text-xs font-bold text-slate-400">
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
                className="w-full h-11 rounded-2xl btn-3d text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #f59e0b, #ea580c)',
                  ['--btn-ledge' as any]: '#b45309'
                }}
              >
                <ExternalLink size={16} strokeWidth={2.6} />
                <span>Pay ₹{premiumPrice} via UPI App</span>
              </button>
            </div>

            {/* Step 2: Submit UTR & Screenshot */}
            <form onSubmit={handleSubmitProof} className="flex flex-col gap-3">
              <div className="font-display font-bold text-xs uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Step 2 · Submit Payment Proof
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
          </>
        )}
      </div>
    </div>
  );
};
