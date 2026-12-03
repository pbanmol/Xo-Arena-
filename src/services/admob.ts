import { storage } from './storage';
import { sound } from './sound';

export const ADMOB_APP_ID = 'ca-app-pub-9562301904514700~7168289282';
export const ADMOB_INTERSTITIAL_UNIT_ID = 'ca-app-pub-9562301904514700/1493290779';
export const ADMOB_TEST_INTERSTITIAL_UNIT_ID = 'ca-app-pub-3940256099942544/1033173712';
export const ONLINE_MATCHES_PER_AD = 5;

const STORAGE_KEY_MATCHES_SINCE_AD = 'online_matches_since_ad';

interface AndroidAdsBridge {
  isAvailable?: () => boolean;
  isInterstitialReady?: () => boolean;
  preloadInterstitial?: () => void;
  showInterstitial?: () => void;
}

interface GoogleAdBreakOptions {
  type: 'start' | 'pause' | 'next' | 'browse' | 'reward';
  name?: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  adBreakDone?: (placementInfo: {
    breakType: string;
    breakName?: string;
    breakFormat?: string;
    breakStatus: string;
  }) => void;
}

function getAndroidAdsBridge(): AndroidAdsBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as any).AndroidAds as AndroidAdsBridge | undefined;
  return bridge && typeof bridge.showInterstitial === 'function' ? bridge : null;
}

export const admobService = {
  isNativeAndroidAdsAvailable(): boolean {
    const bridge = getAndroidAdsBridge();
    return Boolean(bridge && (typeof bridge.isAvailable !== 'function' || bridge.isAvailable()));
  },

  getOnlineMatchesSinceLastAd(): number {
    return storage.get<number>(STORAGE_KEY_MATCHES_SINCE_AD, 0);
  },

  recordOnlineMatchCompleted(): number {
    const nextCount = this.getOnlineMatchesSinceLastAd() + 1;
    storage.set(STORAGE_KEY_MATCHES_SINCE_AD, nextCount);
    if (nextCount >= ONLINE_MATCHES_PER_AD - 1) {
      this.preloadNativeInterstitial();
    }
    return nextCount;
  },

  isOnlineAdDue(): boolean {
    return this.getOnlineMatchesSinceLastAd() >= ONLINE_MATCHES_PER_AD;
  },

  resetOnlineAdCounter(): void {
    storage.set(STORAGE_KEY_MATCHES_SINCE_AD, 0);
  },

  preloadNativeInterstitial(): void {
    try {
      const bridge = getAndroidAdsBridge();
      bridge?.preloadInterstitial?.();
    } catch {
      // Ignore bridge errors in browser environments
    }
  },

  /**
   * Displays a real Google AdMob Interstitial Ad via the native Android SDK bridge.
   * Debug APKs automatically serve Google's official Test Interstitial Ad; Release APKs serve the live unit ID.
   */
  showNativeInterstitial(): Promise<boolean> {
    const bridge = getAndroidAdsBridge();
    if (!bridge || !bridge.showInterstitial) {
      return Promise.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (shown: boolean) => {
        if (settled) return;
        settled = true;
        window.removeEventListener('nativeAdClosed', onNativeAdClosed);
        clearTimeout(safetyTimer);
        resolve(shown);
      };

      const onNativeAdClosed = (event: Event) => {
        const detail = (event as CustomEvent<{ shown?: boolean }>).detail;
        finish(Boolean(detail?.shown));
      };

      const safetyTimer = setTimeout(() => {
        finish(false);
      }, 15000);

      window.addEventListener('nativeAdClosed', onNativeAdClosed);

      try {
        bridge.showInterstitial!();
      } catch {
        finish(false);
      }
    });
  },

  /**
   * Displays a real Google H5 Games Test Interstitial Ad via Google's official Ad Placement API (adBreak).
   * Used in web browser / AI Studio preview where native Android AdMob SDK cannot execute.
   */
  showWebGoogleTestInterstitial(): Promise<boolean> {
    if (typeof window === 'undefined' || typeof (window as any).adBreak !== 'function') {
      return Promise.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      let settled = false;
      let adStarted = false;
      const prevSound = sound.enabled;

      const finish = (shown: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        sound.enabled = prevSound;
        resolve(shown);
      };

      // If ad script is blocked (e.g. ad blocker or offline), never freeze the game
      const safetyTimer = setTimeout(() => {
        if (!adStarted) {
          finish(false);
        }
      }, 4500);

      try {
        const adBreakFn = (window as any).adBreak as (opts: GoogleAdBreakOptions) => void;
        adBreakFn({
          type: 'next',
          name: 'online_match_5',
          beforeAd: () => {
            adStarted = true;
            clearTimeout(safetyTimer);
            sound.enabled = false;
          },
          afterAd: () => {
            sound.enabled = prevSound;
          },
          adBreakDone: (placementInfo) => {
            const shown = placementInfo?.breakStatus === 'viewed' || adStarted;
            finish(shown);
          }
        });
      } catch {
        finish(false);
      }
    });
  },

  /**
   * Shows the real Google Interstitial Ad for the active runtime:
   * - Native Android APK: Google Mobile Ads SDK (Test Ad in Debug APK, Live Ad in Release APK)
   * - Web Browser: Google Ad Placement API Test Interstitial (adsbygoogle.js data-adbreak-test="on")
   */
  async showInterstitialAd(): Promise<boolean> {
    if (this.isNativeAndroidAdsAvailable()) {
      return this.showNativeInterstitial();
    }
    return this.showWebGoogleTestInterstitial();
  }
};
