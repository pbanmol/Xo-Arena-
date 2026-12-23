import React from 'react';
import { SecurityBlockReason, unityAdsService } from '../services/unityAds';
import { sound } from '../services/sound';
import { RefreshCw, Settings, ShieldAlert, X } from 'lucide-react';

interface VpnDnsBlockerModalProps {
  isOpen: boolean;
  reason: SecurityBlockReason;
  onRetry: () => void;
  onClose: () => void;
}

export const VpnDnsBlockerModal: React.FC<VpnDnsBlockerModalProps> = ({
  isOpen,
  reason,
  onRetry,
  onClose
}) => {
  if (!isOpen) return null;

  const isBoth = reason === 'both';
  const isDnsOnly = reason === 'private_dns';

  const heading = isBoth
    ? 'VPN & Private DNS Detected'
    : isDnsOnly
    ? 'Private DNS Detected'
    : 'VPN Connection Detected';

  const bodyText = isBoth
    ? 'Please turn off your VPN app and set Private DNS to Off or Automatic in Android Settings to continue playing online matches.'
    : isDnsOnly
    ? 'Custom Private DNS blocks Unity Ads. Open Android Network Settings and switch Private DNS to Off or Automatic to continue.'
    : 'VPN connections are not allowed during online matches. Please disconnect your VPN and tap Retry to continue.';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="card-3d w-full max-w-xs p-6 flex flex-col items-center text-center animate-in zoom-in-95 duration-200 relative">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onClose();
          }}
          aria-label="Close"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer"
          style={{ backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--text-muted)' }}
        >
          <X size={16} strokeWidth={2.5} />
        </button>

        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mb-3 text-white"
          style={{
            background: 'linear-gradient(135deg, #f43f5e, #e11d48)',
            boxShadow: '0 5px 0 #9f1239'
          }}
        >
          <ShieldAlert size={30} strokeWidth={2.4} />
        </div>

        <h3 className="font-display font-bold text-xl leading-tight" style={{ color: 'var(--text-main)' }}>
          {heading}
        </h3>

        <p className="text-xs font-medium mt-2 mb-5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {bodyText}
        </p>

        <div className="flex flex-col w-full gap-2.5">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              unityAdsService.openNetworkSettings();
            }}
            className="w-full h-11 rounded-2xl btn-3d text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <Settings size={16} strokeWidth={2.5} />
            <span>Open Network Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onRetry();
            }}
            className="w-full h-11 rounded-2xl btn-3d-surface font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            style={{ color: 'var(--text-main)' }}
          >
            <RefreshCw size={15} strokeWidth={2.5} />
            <span>I Turned It Off · Retry</span>
          </button>
        </div>
      </div>
    </div>
  );
};
