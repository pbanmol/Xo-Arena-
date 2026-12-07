package com.xoarena.game;

import android.app.Activity;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import androidx.annotation.NonNull;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "NativeAds")
public class NativeAdsPlugin extends Plugin {
    private static final String TAG = "NativeAdsPlugin";
    private static final String ADMOB_LIVE_INTERSTITIAL_UNIT_ID = "ca-app-pub-9562301904514700/1493290779";
    private static final String ADMOB_TEST_INTERSTITIAL_UNIT_ID = "ca-app-pub-3940256099942544/1033173712";
    private static final long LOAD_WAIT_TIMEOUT_MS = 7000L;
    private static final long[] RETRY_DELAYS_MS = new long[] { 5000L, 15000L, 30000L };

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService bgExecutor = Executors.newSingleThreadExecutor();

    private volatile boolean sdkInitStarted = false;
    private volatile boolean sdkReady = false;
    private boolean isInterstitialLoading = false;
    private boolean adCurrentlyShowing = false;
    private int retryCount = 0;

    private InterstitialAd interstitialAd = null;
    private PluginCall pendingShowCall = null;
    private Runnable pendingTimeoutRunnable = null;
    private Runnable retryLoadRunnable = null;
    private Runnable resumeFallbackRunnable = null;

    @Override
    public void load() {
        super.load();
        ensureSdkInitialized();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        mainHandler.post(() -> {
            if (adCurrentlyShowing && pendingShowCall != null) {
                cancelResumeFallback();
                resumeFallbackRunnable = () -> {
                    if (adCurrentlyShowing && pendingShowCall != null) {
                        Log.w(TAG, "Resolving pending show call via resume fallback");
                        adCurrentlyShowing = false;
                        resolvePendingCall(true, null);
                        loadInterstitialAd();
                    }
                };
                mainHandler.postDelayed(resumeFallbackRunnable, 700L);
            } else if (sdkReady && interstitialAd == null && !isInterstitialLoading) {
                loadInterstitialAd();
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        cancelPendingTimeout();
        cancelRetryLoad();
        cancelResumeFallback();
        adCurrentlyShowing = false;
        resolvePendingCall(false, "destroyed");
        super.handleOnDestroy();
    }

    private void ensureSdkInitialized() {
        if (sdkReady || sdkInitStarted) return;
        Context appContext = getContext() != null ? getContext().getApplicationContext() : null;
        if (appContext == null) return;

        sdkInitStarted = true;
        bgExecutor.execute(() -> {
            try {
                MobileAds.initialize(appContext, status -> mainHandler.post(() -> {
                    sdkReady = true;
                    retryCount = 0;
                    Log.d(TAG, "MobileAds initialized. Loading interstitial ad.");
                    loadInterstitialAd();
                }));
            } catch (Exception e) {
                Log.e(TAG, "MobileAds.initialize failed", e);
                sdkInitStarted = false;
                mainHandler.post(() -> resolvePendingCall(false, "init_failed"));
            }
        });
    }

    private String getActiveInterstitialUnitId() {
        Context context = getContext();
        boolean isDebugBuild =
            context != null &&
            (context.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        return isDebugBuild ? ADMOB_TEST_INTERSTITIAL_UNIT_ID : ADMOB_LIVE_INTERSTITIAL_UNIT_ID;
    }

    private void cancelPendingTimeout() {
        if (pendingTimeoutRunnable != null) {
            mainHandler.removeCallbacks(pendingTimeoutRunnable);
            pendingTimeoutRunnable = null;
        }
    }

    private void cancelRetryLoad() {
        if (retryLoadRunnable != null) {
            mainHandler.removeCallbacks(retryLoadRunnable);
            retryLoadRunnable = null;
        }
    }

    private void cancelResumeFallback() {
        if (resumeFallbackRunnable != null) {
            mainHandler.removeCallbacks(resumeFallbackRunnable);
            resumeFallbackRunnable = null;
        }
    }

    private void scheduleRetryLoad() {
        if (retryCount >= RETRY_DELAYS_MS.length) {
            return;
        }
        long delayMs = RETRY_DELAYS_MS[retryCount++];
        cancelRetryLoad();
        retryLoadRunnable = () -> {
            retryLoadRunnable = null;
            loadInterstitialAd();
        };
        mainHandler.postDelayed(retryLoadRunnable, delayMs);
    }

    private void resolvePendingCall(boolean shown, String errorMessage) {
        cancelPendingTimeout();
        cancelResumeFallback();
        PluginCall call = pendingShowCall;
        pendingShowCall = null;
        if (call != null) {
            JSObject ret = new JSObject();
            ret.put("shown", shown);
            if (errorMessage != null) {
                ret.put("error", errorMessage);
            }
            call.resolve(ret);
        }
    }

    private void loadInterstitialAd() {
        if (!sdkReady) {
            ensureSdkInitialized();
            return;
        }
        if (isInterstitialLoading || interstitialAd != null) {
            return;
        }
        Context context = getContext();
        if (context == null) {
            resolvePendingCall(false, "context_unavailable");
            return;
        }

        cancelRetryLoad();
        isInterstitialLoading = true;
        String adUnitId = getActiveInterstitialUnitId();
        AdRequest adRequest = new AdRequest.Builder().build();

        Log.d(TAG, "Loading interstitial ad unit: " + adUnitId);
        InterstitialAd.load(
            context.getApplicationContext(),
            adUnitId,
            adRequest,
            new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull InterstitialAd loadedAd) {
                    isInterstitialLoading = false;
                    retryCount = 0;
                    interstitialAd = loadedAd;
                    Log.d(TAG, "Interstitial ad loaded and ready.");
                    if (pendingShowCall != null) {
                        cancelPendingTimeout();
                        presentLoadedInterstitial();
                    }
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    isInterstitialLoading = false;
                    interstitialAd = null;
                    Log.w(
                        TAG,
                        "Interstitial failed to load (code=" + loadAdError.getCode() + "): " + loadAdError.getMessage()
                    );
                    if (pendingShowCall != null) {
                        resolvePendingCall(false, loadAdError.getMessage());
                    }
                    scheduleRetryLoad();
                }
            }
        );
    }

    private void presentLoadedInterstitial() {
        Activity activity = getActivity();
        if (interstitialAd == null || activity == null || activity.isFinishing() || activity.isDestroyed()) {
            adCurrentlyShowing = false;
            resolvePendingCall(false, "ad_not_ready");
            loadInterstitialAd();
            return;
        }

        final InterstitialAd adToShow = interstitialAd;
        interstitialAd = null;
        cancelPendingTimeout();
        adCurrentlyShowing = true;

        adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdShowedFullScreenContent() {
                cancelPendingTimeout();
                Log.d(TAG, "Interstitial ad presented fullscreen.");
            }

            @Override
            public void onAdDismissedFullScreenContent() {
                mainHandler.post(() -> {
                    adCurrentlyShowing = false;
                    Log.d(TAG, "Interstitial ad dismissed.");
                    resolvePendingCall(true, null);
                    loadInterstitialAd();
                });
            }

            @Override
            public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                mainHandler.post(() -> {
                    adCurrentlyShowing = false;
                    Log.w(TAG, "Interstitial ad failed to show: " + adError.getMessage());
                    resolvePendingCall(false, adError.getMessage());
                    loadInterstitialAd();
                });
            }
        });

        try {
            adToShow.show(activity);
        } catch (Exception e) {
            Log.e(TAG, "Exception while showing interstitial ad", e);
            adCurrentlyShowing = false;
            resolvePendingCall(false, e.getMessage());
            loadInterstitialAd();
        }
    }

    @PluginMethod
    public void preloadInterstitial(PluginCall call) {
        ensureSdkInitialized();
        mainHandler.post(() -> {
            if (sdkReady) {
                retryCount = 0;
                loadInterstitialAd();
            }
            JSObject ret = new JSObject();
            ret.put("ready", interstitialAd != null);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        ensureSdkInitialized();
        mainHandler.post(() -> {
            if (pendingShowCall != null || adCurrentlyShowing) {
                JSObject busy = new JSObject();
                busy.put("shown", false);
                busy.put("error", "busy");
                call.resolve(busy);
                return;
            }

            pendingShowCall = call;

            if (interstitialAd != null) {
                presentLoadedInterstitial();
                return;
            }

            cancelRetryLoad();
            retryCount = 0;
            cancelPendingTimeout();
            pendingTimeoutRunnable = () -> resolvePendingCall(false, "timeout");
            mainHandler.postDelayed(pendingTimeoutRunnable, LOAD_WAIT_TIMEOUT_MS);

            if (sdkReady) {
                loadInterstitialAd();
            }
        });
    }
}
