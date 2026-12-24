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
  isSdkInitialized?: () => boolean;
  isAdReady?: () => boolean;
  loadRewardedAd?: () => void;
  showRewardedAd?: (requestId: string) => void;
}

interface LegacyAndroidAdBridge {
  isAdReady?: () => boolean;
  showAd?: () => void;
  loadAd?: () => void;
}

interface AndroidSecurityBridgeInterface {
  isVpnOrDnsActive?: () => boolean;
  getSecurityBlockReason?: () => string;
  openNetworkSettings?: () => void;
  openUpiUrl?: (upiUri: string) => boolean;
}

declare global {
  interface Window {
    UnityAdsBridge?: UnityAdsBridgeInterface;
    Android?: LegacyAndroidAdBridge;
    AndroidSecurity?: AndroidSecurityBridgeInterface;
  }
}

class UnityAdsService {
  private lastFailedAttemptAt = 0;
  private readonly RETRY_COOLDOWN_MS = 8000;
  private activeCleanup: (() => void) | null = null;
  private onAdShownCallback: (() => void) | null = null;
  private onAdCompletedCallback: (() => void) | null = null;

  setAnalyticsCallbacks(callbacks: {
    onAdShown?: () => void;
    onAdCompleted?: () => void;
  }): void {
    this.onAdShownCallback = callbacks.onAdShown || null;
    this.onAdCompletedCallback = callbacks.onAdCompleted || null;
  }

  private safeNotifyShown(): void {
    try {
      this.onAdShownCallback?.();
    } catch {
      // never disrupt gameplay or ads
    }
  }

  private safeNotifyCompleted(): void {
    try {
      this.onAdCompletedCallback?.();
    } catch {
      // never disrupt gameplay or ads
    }
  }

  getCompletedMatchesCount(): number {
    try {
      const val = storage.get<number>(STORAGE_KEY_MATCH_COUNT, 0);
      return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 0;
    } catch {
      return 0;
    }
  }

  recordMatchCompleted(isPremium: boolean = false): number {
    if (isPremium) {
      return 0;
    }
    const next = this.getCompletedMatchesCount() + 1;
    try {
      storage.set(STORAGE_KEY_MATCH_COUNT, next);
    } catch {
      // ignore storage errors
    }
    return next;
  }

  isAdDue(isPremium: boolean = false): boolean {
    if (isPremium) return false;
    return this.getCompletedMatchesCount() >= MATCHES_PER_AD;
  }

  resetAdCounter(): void {
    try {
      storage.set(STORAGE_KEY_MATCH_COUNT, 0);
    } catch {
      // ignore
    }
  }

  isInRetryCooldown(): boolean {
    return Date.now() - this.lastFailedAttemptAt < this.RETRY_COOLDOWN_MS;
  }

  isDeviceOnline(): boolean {
    if (typeof navigator === 'undefined') return true;
    return navigator.onLine !== false;
  }

  isBridgeAvailable(): boolean {
    try {
      if (typeof window === 'undefined') return false;
      const hasUnityBridge = Boolean(
        window.UnityAdsBridge && typeof window.UnityAdsBridge.showRewardedAd === 'function'
      );
      const hasLegacyBridge = Boolean(
        window.Android && typeof window.Android.showAd === 'function'
      );
      return hasUnityBridge || hasLegacyBridge;
    } catch {
      return false;
    }
  }

  isAdReady(): boolean {
    try {
      if (typeof window === 'undefined') return false;
      if (window.UnityAdsBridge && typeof window.UnityAdsBridge.isAdReady === 'function') {
        return Boolean(window.UnityAdsBridge.isAdReady());
      }
      if (window.Android && typeof window.Android.isAdReady === 'function') {
        return Boolean(window.Android.isAdReady());
      }
      return false;
    } catch {
      return false;
    }
  }

  getSecurityBlockStatus(): { blocked: boolean; reason: SecurityBlockReason } {
    try {
      if (typeof window === 'undefined' || !window.AndroidSecurity) {
        return { blocked: false, reason: '' };
      }
      const blocked =
        typeof window.AndroidSecurity.isVpnOrDnsActive === 'function'
          ? Boolean(window.AndroidSecurity.isVpnOrDnsActive())
          : false;
      const rawReason =
        typeof window.AndroidSecurity.getSecurityBlockReason === 'function'
          ? String(window.AndroidSecurity.getSecurityBlockReason() || '').toLowerCase()
          : '';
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
    try {
      if (
        typeof window !== 'undefined' &&
        window.AndroidSecurity &&
        typeof window.AndroidSecurity.openNetworkSettings === 'function'
      ) {
        window.AndroidSecurity.openNetworkSettings();
      }
    } catch {
      // ignore
    }
  }

  launchUpiPayment(upiUrl: string): boolean {
    if (!upiUrl || !upiUrl.startsWith('upi://pay')) {
      return false;
    }

    try {
      if (
        typeof window !== 'undefined' &&
        window.AndroidSecurity &&
        typeof window.AndroidSecurity.openUpiUrl === 'function'
      ) {
        const launched = Boolean(window.AndroidSecurity.openUpiUrl(upiUrl));
        if (launched) return true;
      }
    } catch {
      // fall through to anchor fallback
    }

    try {
      if (typeof document !== 'undefined') {
        const link = document.createElement('a');
        link.href = upiUrl;
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return true;
      }
    } catch {
      return false;
    }

    return false;
  }

  /**
   * Silent non-blocking background preload. Never blocks rendering or throws.
   */
  preloadAd(): void {
    try {
      if (typeof window === 'undefined') return;
      if (!this.isDeviceOnline()) return;
      if (this.getSecurityBlockStatus().blocked) return;

      if (window.UnityAdsBridge && typeof window.UnityAdsBridge.loadRewardedAd === 'function') {
        window.UnityAdsBridge.loadRewardedAd();
        return;
      }
      if (window.Android && typeof window.Android.loadAd === 'function') {
        window.Android.loadAd();
      }
    } catch {
      // silently ignore
    }
  }

  cancelActiveRequest(): void {
    if (this.activeCleanup) {
      try {
        this.activeCleanup();
      } catch {
        // ignore
      }
      this.activeCleanup = null;
    }
  }

  /**
   * Strictly non-blocking Unity Ads trigger.
   * Only shows an ad if one is ALREADY pre-loaded (`isAdReady() === true`).
   * If not ready, offline, missing bridge, or errored -> silently continues immediately (0ms).
   */
  showPreloadedAdIfReady(): Promise<UnityAdOutcome> {
    try {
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
          reason: 'no_bridge'
        });
      }

      if (this.isInRetryCooldown()) {
        return Promise.resolve({
          shown: false,
          completed: false,
          blocked: false,
          reason: 'cooldown'
        });
      }

      // Never wait or block UI thread if ad isn't already preloaded
      if (!this.isAdReady()) {
        this.preloadAd();
        return Promise.resolve({
          shown: false,
          completed: false,
          blocked: false,
          reason: 'not_ready'
        });
      }

      // Support legacy window.Android.showAd() safely if present
      if (
        !(window.UnityAdsBridge && typeof window.UnityAdsBridge.showRewardedAd === 'function') &&
        window.Android &&
        typeof window.Android.showAd === 'function'
      ) {
        try {
          this.safeNotifyShown();
          window.Android.showAd();
          this.safeNotifyCompleted();
          return Promise.resolve({
            shown: true,
            completed: true,
            blocked: false,
            reason: 'legacy_bridge'
          });
        } catch {
          this.lastFailedAttemptAt = Date.now();
          return Promise.resolve({
            shown: false,
            completed: false,
            blocked: false,
            reason: 'legacy_bridge_error'
          });
        }
      }

      // Ensure no duplicate listeners ever stay attached
      this.cancelActiveRequest();

      return new Promise<UnityAdOutcome>((resolve) => {
        const requestId = `unity_req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        let settled = false;
        let impressionCounted = false;

        const handleUnityAdEvent = (event: Event) => {
          try {
            const detail = (
              event as CustomEvent<{
                requestId?: string;
                status?: 'started' | 'completed' | 'skipped' | 'failed' | 'blocked';
                detail?: string;
              }>
            ).detail;

            if (!detail || detail.requestId !== requestId) return;

            if (detail.status === 'started') {
              if (!impressionCounted) {
                impressionCounted = true;
                this.safeNotifyShown();
              }
              return;
            }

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
              if (!impressionCounted) {
                impressionCounted = true;
                this.safeNotifyShown();
              }
              if (detail.status === 'completed') {
                this.safeNotifyCompleted();
              }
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
          } catch {
            this.lastFailedAttemptAt = Date.now();
            finish({
              shown: false,
              completed: false,
              blocked: false,
              reason: 'event_error'
            });
          }
        };

        const safetyTimer = setTimeout(() => {
          this.lastFailedAttemptAt = Date.now();
          finish({
            shown: false,
            completed: false,
            blocked: false,
            reason: 'safety_timeout'
          });
        }, 6500);

        const cleanup = () => {
          try {
            window.removeEventListener('unityAdResult', handleUnityAdEvent);
          } catch {
            // ignore
          }
          clearTimeout(safetyTimer);
          if (this.activeCleanup === cleanup) {
            this.activeCleanup = null;
          }
        };

        const finish = (outcome: UnityAdOutcome) => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(outcome);
        };

        this.activeCleanup = cleanup;

        try {
          window.addEventListener('unityAdResult', handleUnityAdEvent);
          window.UnityAdsBridge!.showRewardedAd!(requestId);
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
    } catch {
      this.lastFailedAttemptAt = Date.now();
      return Promise.resolve({
        shown: false,
        completed: false,
        blocked: false,
        reason: 'unexpected_error'
      });
    }
  }

  // Backward-compatible alias
  showRewardedAd(): Promise<UnityAdOutcome> {
    return this.showPreloadedAdIfReady();
  }
}

export const unityAdsService = new UnityAdsService();
