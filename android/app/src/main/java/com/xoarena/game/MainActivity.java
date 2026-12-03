package com.xoarena.game;

import android.Manifest;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;

public class MainActivity extends BridgeActivity {
    private static final int REQUEST_MEDIA_PERMISSION_CODE = 1001;
    private static final String PREFS_THEME = "xo_arena_system_bars";
    private static final String ADMOB_LIVE_INTERSTITIAL_UNIT_ID = "ca-app-pub-9562301904514700/1493290779";
    private static final String ADMOB_TEST_INTERSTITIAL_UNIT_ID = "ca-app-pub-3940256099942544/1033173712";
    private View rootContentView;
    private InterstitialAd interstitialAd = null;
    private boolean isInterstitialLoading = false;
    private boolean pendingShowAfterLoad = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable pendingAdTimeoutRunnable = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Respect status bar, navigation bar, display cutout, and keyboard insets on Android 10-16+
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        rootContentView = findViewById(android.R.id.content);
        if (rootContentView != null) {
            // Restore last applied theme colors immediately on cold start (zero color flash!)
            SharedPreferences prefs = getSharedPreferences(PREFS_THEME, MODE_PRIVATE);
            final String initStatus = prefs.getString("statusHex", "#fff0f3");
            final String initNav = prefs.getString("navHex", "#fff0f3");
            final String initBg = prefs.getString("bgBaseHex", "#fff7f8");
            final boolean initDark = prefs.getBoolean("isDarkBars", false);

            applySystemBarColors(initStatus, initNav, initBg, initDark, false);
            rootContentView.post(() -> applySystemBarColors(initStatus, initNav, initBg, initDark, false));

            ViewCompat.setOnApplyWindowInsetsListener(rootContentView, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout()
                );
                Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                boolean imeVisible = windowInsets.isVisible(WindowInsetsCompat.Type.ime()) && ime.bottom > 0;

                // Prevent double keyboard padding on OEMs (ColorOS/MIUI/OneUI) where the OS
                // already shrinks the window height when the keyboard opens!
                int screenHeight = view.getRootView() != null ? view.getRootView().getHeight() : 0;
                int[] loc = new int[2];
                view.getLocationOnScreen(loc);
                int viewBottomOnScreen = loc[1] + view.getHeight();
                int alreadyShrunkByOs = screenHeight > 0 ? Math.max(0, screenHeight - viewBottomOnScreen) : 0;

                int bottomPadding;
                if (imeVisible) {
                    int neededImePadding = Math.max(0, ime.bottom - alreadyShrunkByOs);
                    bottomPadding = neededImePadding;
                } else {
                    bottomPadding = bars.bottom;
                }

                view.setPadding(bars.left, bars.top, bars.right, bottomPadding);
                notifyWebViewKeyboardState(imeVisible, ime.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }

        // Expose native Android system bar theme & Google AdMob bridges to WebView JavaScript
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(new SystemBarThemeBridge(), "AndroidTheme");
            webView.addJavascriptInterface(new AdMobBridge(), "AndroidAds");
        }

        // Initialize Google Mobile Ads SDK and preload the interstitial ad
        MobileAds.initialize(this, initializationStatus -> runOnUiThread(this::loadInterstitialAd));

        requestImageAccessPermission();
    }

    private void notifyWebViewKeyboardState(final boolean open, final int heightPx) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        webView.post(() -> {
            String js = "window.dispatchEvent(new CustomEvent('nativeKeyboard',{detail:{open:"
                + (open ? "true" : "false")
                + ",height:" + heightPx + "}}));";
            webView.evaluateJavascript(js, null);
        });
    }

    private void applySystemBarColors(
        String statusHex,
        String navHex,
        String bgBaseHex,
        boolean isDarkBars,
        boolean persist
    ) {
        try {
            int statusColor = Color.parseColor(statusHex);
            int navColor = Color.parseColor(navHex);
            Window window = getWindow();
            if (window == null) return;

            if (persist) {
                getSharedPreferences(PREFS_THEME, MODE_PRIVATE)
                    .edit()
                    .putString("statusHex", statusHex)
                    .putString("navHex", navHex)
                    .putString("bgBaseHex", bgBaseHex)
                    .putBoolean("isDarkBars", isDarkBars)
                    .apply();
            }

            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            window.setStatusBarColor(statusColor);
            window.setNavigationBarColor(navColor);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.setStatusBarContrastEnforced(false);
                window.setNavigationBarContrastEnforced(false);
            }

            View decorView = window.getDecorView();
            if (decorView != null) {
                decorView.setBackgroundColor(statusColor);
            }

            if (rootContentView != null) {
                // On Android 15+ edge-to-edge, content padding area displays rootContentView background
                rootContentView.setBackgroundColor(statusColor);
                WindowInsetsControllerCompat controller =
                    WindowCompat.getInsetsController(window, rootContentView);
                if (controller != null) {
                    controller.setAppearanceLightStatusBars(!isDarkBars);
                    controller.setAppearanceLightNavigationBars(!isDarkBars);
                }
            }
        } catch (IllegalArgumentException ignored) {
            // Ignore invalid hex values
        }
    }

    private class SystemBarThemeBridge {
        @JavascriptInterface
        public void setSystemBars(
            final String statusHex,
            final String navHex,
            final String bgBaseHex,
            final boolean isDarkBars
        ) {
            runOnUiThread(() -> applySystemBarColors(statusHex, navHex, bgBaseHex, isDarkBars, true));
        }
    }

    private void notifyWebViewAdClosed(final boolean shown) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        webView.post(() -> {
            String js = "window.dispatchEvent(new CustomEvent('nativeAdClosed',{detail:{shown:"
                + (shown ? "true" : "false") + "}}));";
            webView.evaluateJavascript(js, null);
        });
    }

    private void cancelPendingAdTimeout() {
        if (pendingAdTimeoutRunnable != null) {
            mainHandler.removeCallbacks(pendingAdTimeoutRunnable);
            pendingAdTimeoutRunnable = null;
        }
    }

    private String getActiveInterstitialUnitId() {
        boolean isDebugBuild = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        return isDebugBuild ? ADMOB_TEST_INTERSTITIAL_UNIT_ID : ADMOB_LIVE_INTERSTITIAL_UNIT_ID;
    }

    private void loadInterstitialAd() {
        if (isInterstitialLoading || interstitialAd != null) {
            return;
        }
        isInterstitialLoading = true;
        AdRequest adRequest = new AdRequest.Builder().build();
        InterstitialAd.load(
            this,
            getActiveInterstitialUnitId(),
            adRequest,
            new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull InterstitialAd loadedAd) {
                    isInterstitialLoading = false;
                    interstitialAd = loadedAd;
                    if (pendingShowAfterLoad) {
                        pendingShowAfterLoad = false;
                        cancelPendingAdTimeout();
                        presentLoadedInterstitial();
                    }
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    isInterstitialLoading = false;
                    interstitialAd = null;
                    if (pendingShowAfterLoad) {
                        pendingShowAfterLoad = false;
                        cancelPendingAdTimeout();
                        notifyWebViewAdClosed(false);
                    }
                }
            }
        );
    }

    private void presentLoadedInterstitial() {
        if (interstitialAd == null) {
            notifyWebViewAdClosed(false);
            loadInterstitialAd();
            return;
        }
        final InterstitialAd adToShow = interstitialAd;
        interstitialAd = null;
        adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                loadInterstitialAd();
                notifyWebViewAdClosed(true);
            }

            @Override
            public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                loadInterstitialAd();
                notifyWebViewAdClosed(false);
            }
        });
        adToShow.show(MainActivity.this);
    }

    private class AdMobBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public boolean isInterstitialReady() {
            return interstitialAd != null;
        }

        @JavascriptInterface
        public void preloadInterstitial() {
            runOnUiThread(MainActivity.this::loadInterstitialAd);
        }

        @JavascriptInterface
        public void showInterstitial() {
            runOnUiThread(() -> {
                if (interstitialAd != null) {
                    pendingShowAfterLoad = false;
                    cancelPendingAdTimeout();
                    presentLoadedInterstitial();
                } else {
                    pendingShowAfterLoad = true;
                    cancelPendingAdTimeout();
                    pendingAdTimeoutRunnable = () -> {
                        if (pendingShowAfterLoad) {
                            pendingShowAfterLoad = false;
                            notifyWebViewAdClosed(false);
                        }
                    };
                    mainHandler.postDelayed(pendingAdTimeoutRunnable, 2500);
                    loadInterstitialAd();
                }
            });
        }
    }

    private void requestImageAccessPermission() {
        String permission;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            permission = Manifest.permission.READ_MEDIA_IMAGES;
        } else {
            permission = Manifest.permission.READ_EXTERNAL_STORAGE;
        }

        if (ContextCompat.checkSelfPermission(this, permission) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[]{permission}, REQUEST_MEDIA_PERMISSION_CODE);
        }
    }
}
