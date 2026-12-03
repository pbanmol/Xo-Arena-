import { Capacitor, registerPlugin } from '@capacitor/core';
import { storage } from './storage';

export const ADMOB_APP_ID = 'ca-app-pub-9562301904514700~7168289282';
export const ADMOB_INTERSTITIAL_UNIT_ID = 'ca-app-pub-9562301904514700/1493290779';
export const ADMOB_TEST_INTERSTITIAL_UNIT_ID = 'ca-app-pub-3940256099942544/1033173712';
export const ONLINE_MATCHES_PER_AD = 5;

const STORAGE_KEY_MATCHES_SINCE_AD = 'online_matches_since_ad';

interface NativeAdsPlugin {
  preloadInterstitial(): Promise<{ ready: boolean }>;
  showInterstitial(): Promise<{ shown: boolean; error?: string }>;
}

const NativeAds = registerPlugin<NativeAdsPlugin>('NativeAds');

export const admobService = {
  isNativeAndroidAdsAvailable(): boolean {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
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
    if (!this.isNativeAndroidAdsAvailable()) return;
    NativeAds.preloadInterstitial().catch(() => {});
  },

  /**
   * Shows a real Google AdMob Interstitial Ad via the native Android Capacitor plugin.
   * - Debug APK: serves Google's official Test Interstitial Ad (ca-app-pub-3940256099942544/1033173712).
   * - Release APK/AAB: serves live AdMob Interstitial Ad (ca-app-pub-9562301904514700/1493290779).
   * - Web Browser: returns false cleanly (no fake popup, no AdSense overlay interference).
   */
  async showInterstitialAd(): Promise<boolean> {
    if (!this.isNativeAndroidAdsAvailable()) {
      return false;
    }

    try {
      const result = await NativeAds.showInterstitial();
      return Boolean(result?.shown);
    } catch {
      return false;
    }
  }
};
