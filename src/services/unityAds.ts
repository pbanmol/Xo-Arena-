import { storage } from './storage';

export const UNITY_GAME_ID = '800553499';
export const UNITY_PLACEMENT_ID = 'Rewarded_Android';
export const UNITY_TEST_MODE = false;
export const MATCHES_PER_AD = 5;

const STORAGE_KEY_MATCH_COUNT = 'total_matches_since_ad';

export type SecurityBlockReason = '' | 'vpn' | 'private_dns' | 'both';

export interface UnityAdOutcome {
  shown: boolean;
  completed: boolean;
  blocked: boolean;
  skippedOffline?: boolean;
  reason?: string;
  bridgeMissing?: boolean;
}

interface UnityAdsBridgeInterface {
  isSdkInitialized: () => boolean;
  isAdReady: () => boolean;
  loadRewardedAd: () => void;
  showRewardedAd: (requestId: string) => void;
}

interface AndroidSecurityBridgeInterface {
  isVpnOrDnsActive: () => boolean;
  getSecurityBlockReason: () => string;
  openNetworkSettings: () => void;
  openUpiUrl: (upiUri: string) => boolean;
}

declare global {
  interface Window {
    UnityAdsBridge?: UnityAdsBridgeInterface;
    AndroidSecurity?: AndroidSecurityBridgeInterface;
  }
}

class UnityAdsService {
  private lastFailedAttemptAt = 0;
  private readonly RETRY_COOLDOWN_MS = 10000;

  getCompletedMatchesCount(): number {
    const val = storage.get<number>(STORAGE_KEY_MATCH_COUNT, 0);
    return typeof val === 'number' && val >= 0 ? val : 0;
  }

  recordMatchCompleted(isPremium: boolean = false): number {
    if (isPremium) {
      return 0;
    }
    const next = this.getCompletedMatchesCount() + 1;
    storage.set(STORAGE_KEY_MATCH_COUNT, next);
    return next;
  }

  isAdDue(isPremium: boolean = false): boolean {
    if (isPremium) return false;
    return this.getCompletedMatchesCount() >= MATCHES_PER_AD;
  }

  resetAdCounter(): void {
    storage.set(STORAGE_KEY_MATCH_COUNT, 0);
  }

  isInRetryCooldown(): boolean {
    return Date.now() - this.lastFailedAttemptAt < this.RETRY_COOLDOWN_MS;
  }

  isDeviceOnline(): boolean {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine !== false;
  }

  isBridgeAvailable(): boolean {
    return typeof window !== 'undefined' && Boolean(window.UnityAdsBridge?.showRewardedAd);
  }

  isAdReady(): boolean {
    if (typeof window === 'undefined' || !window.UnityAdsBridge?.isAdReady) {
      return false;
    }
    try {
      return Boolean(window.UnityAdsBridge.isAdReady());
    } catch {
      return false;
    }
  }

  getSecurityBlockStatus(): { blocked: boolean; reason: SecurityBlockReason } {
    if (typeof window === 'undefined' || !window.AndroidSecurity) {
      return { blocked: false, reason: '' };
    }
    try {
      const blocked = Boolean(window.AndroidSecurity.isVpnOrDnsActive?.());
      const rawReason = String(window.AndroidSecurity.getSecurityBlockReason?.() || '').toLowerCase();
      const reason: SecurityBlockReason =
        rawReason === 'both' || rawReason === 'vpn' || rawReason === 'private_dns'
          ? rawReason
          : blocked
          ? 'vpn'
          : '';
      return { blocked: blocked || Boolean(reason), reason };
    } catch {
      return { blocked: false, reason: '' };
    }
  }

  openNetworkSettings(): void {
    if (typeof window !== 'undefined' && window.AndroidSecurity?.openNetworkSettings) {
      try {
        window.AndroidSecurity.openNetworkSettings();
      } catch {
        // ignore
      }
    }
  }

  launchUpiPayment(upiUrl: string): boolean {
    if (!upiUrl || !upiUrl.startsWith('upi://pay')) {
      return false;
    }

    if (typeof window !== 'undefined' && window.AndroidSecurity?.openUpiUrl) {
      try {
        const launched = Boolean(window.AndroidSecurity.openUpiUrl(upiUrl));
        if (launched) return true;
      } catch {
        // fall through to anchor fallback
      }
    }

    if (typeof document !== 'undefined') {
      try {
        const link = document.createElement('a');
        link.href = upiUrl;
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return true;
      } catch {
        return false;
      }
    }

    return false;
  }

  preloadAd(): void {
    if (typeof window === 'undefined') return;
    if (!this.isDeviceOnline()) return;
    if (this.getSecurityBlockStatus().blocked) return;
    if (window.UnityAdsBridge?.loadRewardedAd) {
      try {
        window.UnityAdsBridge.loadRewardedAd();
      } catch {
        // ignore
      }
    }
  }

  showRewardedAd(): Promise<UnityAdOutcome> {
    if (!this.isDeviceOnline()) {
      return Promise.resolve({
        shown: false,
        completed: false,
        blocked: false,
        skippedOffline: true,
        reason: 'offline'
      });
    }

    const security = this.getSecurityBlockStatus();
    if (security.blocked) {
      return Promise.resolve({
        shown: false,
        completed: false,
        blocked: true,
        reason: security.reason || 'vpn'
      });
    }

    if (!this.isBridgeAvailable()) {
      return Promise.resolve({
        shown: false,
        completed: false,
        blocked: false,
        bridgeMissing: true,
        reason: 'browser_preview'
      });
    }

    return new Promise((resolve) => {
      const requestId = `unity_req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      let settled = false;

      const cleanup = () => {
        window.removeEventListener('unityAdResult', handleUnityAdEvent);
        clearTimeout(safetyTimer);
      };

      const finish = (outcome: UnityAdOutcome) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(outcome);
      };

      const handleUnityAdEvent = (event: Event) => {
        const detail = (
          event as CustomEvent<{
            requestId?: string;
            status?: 'completed' | 'skipped' | 'failed' | 'blocked';
            detail?: string;
          }>
        ).detail;

        if (!detail || detail.requestId !== requestId) return;

        if (detail.status === 'blocked') {
          finish({
            shown: false,
            completed: false,
            blocked: true,
            reason: detail.detail || 'vpn'
          });
          return;
        }

        if (detail.status === 'completed' || detail.status === 'skipped') {
          finish({
            shown: true,
            completed: detail.status === 'completed',
            blocked: false,
            reason: detail.detail
          });
          return;
        }

        this.lastFailedAttemptAt = Date.now();
        finish({
          shown: false,
          completed: false,
          blocked: false,
          reason: detail.detail || 'failed'
        });
      };

      const safetyTimer = setTimeout(() => {
        this.lastFailedAttemptAt = Date.now();
        finish({
          shown: false,
          completed: false,
          blocked: false,
          reason: 'timeout'
        });
      }, 9000);

      window.addEventListener('unityAdResult', handleUnityAdEvent);

      try {
        window.UnityAdsBridge!.showRewardedAd(requestId);
      } catch {
        this.lastFailedAttemptAt = Date.now();
        finish({
          shown: false,
          completed: false,
          blocked: false,
          reason: 'bridge_error'
        });
      }
    });
  }
}

export const unityAdsService = new UnityAdsService();
