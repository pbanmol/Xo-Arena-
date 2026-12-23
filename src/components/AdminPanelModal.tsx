import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { UpgradeRequest } from '../types/game';
import {
  acquireAdminSessionLock,
  ADMIN_EMAIL,
  isAuthorizedAdminUser,
  listenToUpgradeRequests,
  refreshAdminSessionLock,
  releaseAdminSessionLock,
  reviewUpgradeRequest
} from '../services/firebase';
import { sound } from '../services/sound';
import {
  Check,
  Image as ImageIcon,
  Lock,
  ShieldCheck,
  X,
  XCircle
} from 'lucide-react';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onToast
}) => {
  const [requests, setRequests] = useState<UpgradeRequest[]>([]);
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [lockState, setLockState] = useState<'checking' | 'granted' | 'denied'>('checking');
  const [lockError, setLockError] = useState<string>('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const authorized = isAuthorizedAdminUser(currentUser);

  useEffect(() => {
    if (!isOpen) return;

    if (!authorized) {
      setLockState('denied');
      setLockError('Access Denied: Only the single authorized Admin account can access this panel.');
      return;
    }

    const sessionId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let active = true;
    let unsubRequests: (() => void) | null = null;
    let heartbeatTimer: any = null;

    setLockState('checking');
    setLockError('');

    acquireAdminSessionLock(sessionId).then((res) => {
      if (!active) return;
      if (!res.acquired) {
        setLockState('denied');
        setLockError(res.reason || 'Another admin session is active.');
        return;
      }

      setLockState('granted');
      heartbeatTimer = setInterval(() => {
        refreshAdminSessionLock(sessionId);
      }, 15000);

      unsubRequests = listenToUpgradeRequests(
        (list) => {
          if (active) setRequests(list);
        },
        (err) => {
          if (active) {
            onToast(err?.message || 'Could not load upgrade requests.', 'error');
          }
        }
      );
    });

    return () => {
      active = false;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (unsubRequests) unsubRequests();
      releaseAdminSessionLock(sessionId);
    };
  }, [isOpen, authorized, onToast]);

  if (!isOpen) return null;

  const filteredRequests = requests.filter((req) => {
    if (filter === 'all') return true;
    return req.status === filter;
  });

  const handleDecision = async (req: UpgradeRequest, decision: 'approved' | 'rejected') => {
    if (!authorized || lockState !== 'granted') return;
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
      onToast(err?.message || 'Action failed. Check Firestore rules.', 'error');
    } finally {
      setBusyUid(null);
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
                Admin Panel
              </h3>
              <p className="text-[11px] font-mono font-semibold truncate" style={{ color: 'var(--text-muted)' }}>
                {ADMIN_EMAIL}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="Close Admin Panel"
            className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer flex-shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-muted)' }}
          >
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>

        {lockState !== 'granted' ? (
          <div
            className="p-6 rounded-2xl border-2 flex flex-col items-center text-center gap-3"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: lockState === 'denied' ? 'var(--danger)' : 'var(--border-subtle)'
            }}
          >
            <Lock size={34} strokeWidth={2.4} className={lockState === 'denied' ? 'text-rose-500' : ''} style={lockState === 'checking' ? { color: 'var(--accent-primary)' } : undefined} />
            <div className="font-display font-bold text-base" style={{ color: 'var(--text-main)' }}>
              {lockState === 'checking' ? 'Verifying Admin Session...' : 'Access Restricted'}
            </div>
            {lockError && (
              <p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {lockError}
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Filter Tabs */}
            <div
              className="grid grid-cols-4 gap-1 p-1 rounded-2xl border-2"
              style={{
                backgroundColor: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              {(['pending', 'approved', 'rejected', 'all'] as const).map((tab) => {
                const count =
                  tab === 'all' ? requests.length : requests.filter((r) => r.status === tab).length;
                const active = filter === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setFilter(tab);
                    }}
                    className={`h-9 rounded-xl font-display font-bold text-[11px] capitalize cursor-pointer transition-all ${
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

            {/* Requests List */}
            {filteredRequests.length === 0 ? (
              <div
                className="py-10 text-center text-xs font-semibold rounded-2xl border"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)'
                }}
              >
                No {filter === 'all' ? '' : filter} upgrade requests found.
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
                        ₹{req.amount || 49}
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
