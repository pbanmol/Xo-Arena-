package com.xoarena.game;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.os.Handler;
import android.os.Looper;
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
    private static final String ADMOB_LIVE_INTERSTITIAL_UNIT_ID = "ca-app-pub-9562301904514700/1493290779";
    private static final String ADMOB_TEST_INTERSTITIAL_UNIT_ID = "ca-app-pub-3940256099942544/1033173712";

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService bgExecutor = Executors.newSingleThreadExecutor();

    private volatile boolean sdkInitialized = false;
    private boolean isInterstitialLoading = false;
    private InterstitialAd interstitialAd = null;
    private PluginCall pendingShowCall = null;
    private Runnable pendingTimeoutRunnable = null;

    @Override
    public void load() {
        super.load();
        ensureSdkInitialized();
    }

    private void ensureSdkInitialized() {
        if (sdkInitialized) return;
        sdkInitialized = true;
        bgExecutor.execute(() -> {
            try {
                MobileAds.initialize(getContext(), status -> mainHandler.post(this::loadInterstitialAd));
            } catch (Exception ignored) {
                sdkInitialized = false;
            }
        });
    }

    private String getActiveInterstitialUnitId() {
        boolean isDebugBuild = (getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        return isDebugBuild ? ADMOB_TEST_INTERSTITIAL_UNIT_ID : ADMOB_LIVE_INTERSTITIAL_UNIT_ID;
    }

    private void cancelPendingTimeout() {
        if (pendingTimeoutRunnable != null) {
            mainHandler.removeCallbacks(pendingTimeoutRunnable);
            pendingTimeoutRunnable = null;
        }
    }

    private void resolvePendingCall(boolean shown, String errorMessage) {
        cancelPendingTimeout();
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
        if (isInterstitialLoading || interstitialAd != null) {
            return;
        }
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            resolvePendingCall(false, "activity_unavailable");
            return;
        }

        isInterstitialLoading = true;
        AdRequest adRequest = new AdRequest.Builder().build();
        InterstitialAd.load(
            activity,
            getActiveInterstitialUnitId(),
            adRequest,
            new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull InterstitialAd loadedAd) {
                    isInterstitialLoading = false;
                    interstitialAd = loadedAd;
                    if (pendingShowCall != null) {
                        cancelPendingTimeout();
                        presentLoadedInterstitial();
                    }
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    isInterstitialLoading = false;
                    interstitialAd = null;
                    if (pendingShowCall != null) {
                        resolvePendingCall(false, loadAdError.getMessage());
                    }
                }
            }
        );
    }

    private void presentLoadedInterstitial() {
        Activity activity = getActivity();
        if (interstitialAd == null || activity == null || activity.isFinishing() || activity.isDestroyed()) {
            resolvePendingCall(false, "ad_not_ready");
            loadInterstitialAd();
            return;
        }

        final InterstitialAd adToShow = interstitialAd;
        interstitialAd = null;
        adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                loadInterstitialAd();
                resolvePendingCall(true, null);
            }

            @Override
            public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                loadInterstitialAd();
                resolvePendingCall(false, adError.getMessage());
            }
        });
        adToShow.show(activity);
    }

    @PluginMethod
    public void preloadInterstitial(PluginCall call) {
        ensureSdkInitialized();
        mainHandler.post(this::loadInterstitialAd);
        JSObject ret = new JSObject();
        ret.put("ready", interstitialAd != null);
        call.resolve(ret);
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        ensureSdkInitialized();
        mainHandler.post(() -> {
            if (pendingShowCall != null) {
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

            cancelPendingTimeout();
            pendingTimeoutRunnable = () -> resolvePendingCall(false, "timeout");
            mainHandler.postDelayed(pendingTimeoutRunnable, 3500);
            loadInterstitialAd();
        });
    }
}
