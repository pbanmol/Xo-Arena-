import { Capacitor, registerPlugin } from '@capacitor/core';
import { storage } from './storage';

export const ADMOB_APP_ID = 'ca-app-pub-9562301904514700~7168289282';
export const ADMOB_INTERSTITIAL_UNIT_ID = 'ca-app-pub-9562301904514700/1493290779';
export const ADMOB_TEST_INTERSTITIAL_UNIT_ID = 'ca-app-pub-3940256099942544/1033173712';
export const ONLINE_MATCHES_PER_AD = 5;

const STORAGE_KEY_MATCHES_SINCE_AD = 'online_matches_since_ad';
const RETRY_COOLDOWN_MS = 20000;

interface NativeAdsPlugin {
  preloadInterstitial(): Promise<{ ready: boolean }>;
  showInterstitial(): Promise<{ shown: boolean; error?: string }>;
}

const NativeAds = registerPlugin<NativeAdsPlugin>('NativeAds');

let lastFailedAdAttemptAt = 0;

export const admobService = {
  isNativeAndroidAdsAvailable(): boolean {
    try {
      return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    } catch {
      return false;
    }
  },

  getOnlineMatchesSinceLastAd(): number {
    const raw = Number(storage.get<number>(STORAGE_KEY_MATCHES_SINCE_AD, 0));
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
  },

  recordOnlineMatchCompleted(): number {
    const nextCount = this.getOnlineMatchesSinceLastAd() + 1;
    storage.set(STORAGE_KEY_MATCHES_SINCE_AD, nextCount);
    // Allow a fresh ad attempt after every newly completed online match
    lastFailedAdAttemptAt = 0;
    if (nextCount >= ONLINE_MATCHES_PER_AD - 2) {
      this.preloadNativeInterstitial();
    }
    return nextCount;
  },

  isOnlineAdDue(): boolean {
    return this.getOnlineMatchesSinceLastAd() >= ONLINE_MATCHES_PER_AD;
  },

  isInRetryCooldown(): boolean {
    if (!lastFailedAdAttemptAt) return false;
    return Date.now() - lastFailedAdAttemptAt < RETRY_COOLDOWN_MS;
  },

  resetOnlineAdCounter(): void {
    lastFailedAdAttemptAt = 0;
    storage.set(STORAGE_KEY_MATCHES_SINCE_AD, 0);
  },

  preloadNativeInterstitial(): void {
    if (!this.isNativeAndroidAdsAvailable()) return;
    NativeAds.preloadInterstitial().catch(() => {});
  },

  /**
   * Shows a real Google AdMob Interstitial Ad via the native Android Capacitor plugin.
   * - Debug APK: serves Google's official Test Interstitial Ad (ca-app-pub-3940256099942544/1033173712).
   * - Release APK/AAB: serves live AdMob Interstitial Ad (ca-app-pub-9562301904514700/1493290779).
   * - Web Browser: returns false immediately (no fake popup, no AdSense overlay).
   */
  async showInterstitialAd(): Promise<boolean> {
    if (!this.isNativeAndroidAdsAvailable()) {
      return false;
    }

    try {
      const result = await NativeAds.showInterstitial();
      if (result?.shown) {
        lastFailedAdAttemptAt = 0;
        return true;
      }
      lastFailedAdAttemptAt = Date.now();
      return false;
    } catch {
      lastFailedAdAttemptAt = Date.now();
      return false;
    }
  }
};
