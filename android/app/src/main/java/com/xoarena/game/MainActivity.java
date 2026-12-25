package com.xoarena.game;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.unity3d.ads.IUnityAdsInitializationListener;
import com.unity3d.ads.IUnityAdsLoadListener;
import com.unity3d.ads.IUnityAdsShowListener;
import com.unity3d.ads.UnityAds;
import com.unity3d.ads.UnityAdsLoadOptions;
import com.unity3d.ads.UnityAdsShowOptions;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "XOArenaMain";
    private static final int REQUEST_MEDIA_PERMISSION_CODE = 1001;
    private static final String PREFS_THEME = "xo_arena_system_bars";

    // Live Unity Ads Configuration
    private static final String UNITY_GAME_ID = "800553499";
    private static final String UNITY_PLACEMENT_ID = "Rewarded_Android";
    private static final boolean UNITY_TEST_MODE = false;
    private static final long AD_WAIT_TIMEOUT_MS = 7000L;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private View rootContentView;

    // Unity Ads State
    private volatile boolean unitySdkInitialized = false;
    private volatile boolean unitySdkInitializing = false;
    private volatile boolean unityAdLoaded = false;
    private volatile boolean unityAdLoading = false;
    private volatile boolean unityAdShowing = false;
    private String pendingAdRequestId = null;
    private String activeAdRequestId = null;
    private Runnable adWaitTimeoutRunnable = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Respect status bar, navigation bar, display cutout, and keyboard insets on Android 10-16+
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        rootContentView = findViewById(android.R.id.content);
        if (rootContentView != null) {
            // Restore last applied theme colors immediately on cold start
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

                int screenHeight = view.getRootView() != null ? view.getRootView().getHeight() : 0;
                int[] loc = new int[2];
                view.getLocationOnScreen(loc);
                int viewBottomOnScreen = loc[1] + view.getHeight();
                int alreadyShrunkByOs = screenHeight > 0 ? Math.max(0, screenHeight - viewBottomOnScreen) : 0;

                int bottomPadding;
                if (imeVisible) {
                    bottomPadding = Math.max(0, ime.bottom - alreadyShrunkByOs);
                } else {
                    bottomPadding = bars.bottom;
                }

                view.setPadding(bars.left, bars.top, bars.right, bottomPadding);
                notifyWebViewKeyboardState(imeVisible, ime.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }

        // Expose native Android WebView JavascriptInterface Bridges
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(new SystemBarThemeBridge(), "AndroidTheme");
            webView.addJavascriptInterface(new UnityAdsBridge(), "UnityAdsBridge");
            webView.addJavascriptInterface(new AndroidSecurityBridge(), "AndroidSecurity");
        }

        requestImageAccessPermission();

        // Initialize Unity Ads only when VPN & Private DNS blocker is inactive
        if (!isVpnOrDnsActive()) {
            initializeUnityAdsSdk();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        // When returning from Settings after turning off VPN/DNS, notify WebView & prepare Unity Ads
        boolean blocked = isVpnOrDnsActive();
        dispatchSecurityStateToWeb(blocked, getSecurityBlockReason());
        if (!blocked) {
            if (!unitySdkInitialized && !unitySdkInitializing) {
                initializeUnityAdsSdk();
            } else if (unitySdkInitialized && !unityAdLoaded && !unityAdLoading) {
                loadUnityRewardedAd();
            }
        }
    }

    @Override
    public void onDestroy() {
        cancelAdTimeout();
        super.onDestroy();
    }

    // =====================================================================
    // OS-Level VPN & Private DNS Blocker
    // =====================================================================

    private String getSecurityBlockReason() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return "";

        boolean vpnActive = false;
        boolean dnsActive = false;

        try {
            Network activeNetwork = cm.getActiveNetwork();
            if (activeNetwork != null) {
                NetworkCapabilities activeCaps = cm.getNetworkCapabilities(activeNetwork);
                if (activeCaps != null && activeCaps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) {
                    vpnActive = true;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    LinkProperties lp = cm.getLinkProperties(activeNetwork);
                    if (lp != null && lp.isPrivateDnsActive()) {
                        String dnsHost = lp.getPrivateDnsServerName();
                        if (dnsHost != null && !dnsHost.trim().isEmpty()) {
                            dnsActive = true;
                        }
                    }
                }
            }

            if (!vpnActive) {
                Network[] allNetworks = cm.getAllNetworks();
                if (allNetworks != null) {
                    for (Network net : allNetworks) {
                        if (net == null) continue;
                        NetworkCapabilities caps = cm.getNetworkCapabilities(net);
                        if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) {
                            vpnActive = true;
                            break;
                        }
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Security network inspection notice", e);
        }

        if (vpnActive && dnsActive) return "both";
        if (vpnActive) return "vpn";
        if (dnsActive) return "private_dns";
        return "";
    }

    public boolean isVpnOrDnsActive() {
        return !getSecurityBlockReason().isEmpty();
    }

    // =====================================================================
    // Official Unity Ads SDK (v4.22.0) Integration
    // =====================================================================

    private void initializeUnityAdsSdk() {
        try {
            if (unitySdkInitialized || unitySdkInitializing || isVpnOrDnsActive()) return;
            if (!UnityAds.isSupported()) {
                Log.w(TAG, "Unity Ads is not supported on this device.");
                return;
            }

            unitySdkInitializing = true;
            UnityAds.initialize(
                getApplicationContext(),
                UNITY_GAME_ID,
                UNITY_TEST_MODE,
                new IUnityAdsInitializationListener() {
                    @Override
                    public void onInitializationComplete() {
                        mainHandler.post(() -> {
                            unitySdkInitializing = false;
                            unitySdkInitialized = true;
                            Log.d(TAG, "Unity Ads SDK initialized.");
                            if (!isVpnOrDnsActive()) {
                                loadUnityRewardedAd();
                            }
                        });
                    }

                    @Override
                    public void onInitializationFailed(UnityAds.UnityAdsInitializationError error, String message) {
                        mainHandler.post(() -> {
                            unitySdkInitializing = false;
                            unitySdkInitialized = false;
                            Log.e(TAG, "Unity Ads init failed: " + error + " - " + message);
                            if (pendingAdRequestId != null) {
                                String reqId = pendingAdRequestId;
                                pendingAdRequestId = null;
                                cancelAdTimeout();
                                dispatchUnityAdEvent(reqId, "failed", message != null ? message : "init_failed");
                            }
                        });
                    }
                }
            );
        } catch (Exception e) {
            unitySdkInitializing = false;
            Log.w(TAG, "Unity Ads init exception", e);
        }
    }

    private void loadUnityRewardedAd() {
        try {
            if (isVpnOrDnsActive()) {
                unityAdLoaded = false;
                return;
            }
            if (!unitySdkInitialized) {
                initializeUnityAdsSdk();
                return;
            }
            if (unityAdLoading || unityAdLoaded) return;

            unityAdLoading = true;
            UnityAds.load(UNITY_PLACEMENT_ID, new UnityAdsLoadOptions(), new IUnityAdsLoadListener() {
                @Override
                public void onUnityAdsAdLoaded(String placementId) {
                    mainHandler.post(() -> {
                        unityAdLoading = false;
                        unityAdLoaded = true;
                        Log.d(TAG, "Unity Ad loaded: " + placementId);
                    });
                }

                @Override
                public void onUnityAdsFailedToLoad(
                    String placementId,
                    UnityAds.UnityAdsLoadError error,
                    String message
                ) {
                    mainHandler.post(() -> {
                        unityAdLoading = false;
                        unityAdLoaded = false;
                        Log.w(TAG, "Unity Ad load failed [" + error + "]: " + message);
                        if (pendingAdRequestId != null) {
                            String reqId = pendingAdRequestId;
                            pendingAdRequestId = null;
                            cancelAdTimeout();
                            dispatchUnityAdEvent(reqId, "failed", message != null ? message : "load_failed");
                        }
                    });
                }
            });
        } catch (Exception e) {
            unityAdLoading = false;
            unityAdLoaded = false;
            Log.w(TAG, "Unity Ad load exception", e);
        }
    }

    private void presentUnityRewardedAd(final String requestId) {
        if (isVpnOrDnsActive()) {
            unityAdLoaded = false;
            dispatchUnityAdEvent(requestId, "blocked", getSecurityBlockReason());
            return;
        }
        if (isFinishing() || isDestroyed()) {
            dispatchUnityAdEvent(requestId, "failed", "activity_unavailable");
            return;
        }

        unityAdLoaded = false;
        unityAdShowing = true;
        activeAdRequestId = requestId;

        try {
            UnityAds.show(MainActivity.this, UNITY_PLACEMENT_ID, new UnityAdsShowOptions(), new IUnityAdsShowListener() {
                @Override
                public void onUnityAdsShowStart(String placementId) {
                    mainHandler.post(() -> {
                        Log.d(TAG, "Unity Ad show started: " + placementId);
                        String reqId = activeAdRequestId != null ? activeAdRequestId : requestId;
                        dispatchUnityAdEvent(reqId, "started", placementId != null ? placementId : UNITY_PLACEMENT_ID);
                    });
                }

                @Override
                public void onUnityAdsShowClick(String placementId) {
                    Log.d(TAG, "Unity Ad clicked: " + placementId);
                }

                @Override
                public void onUnityAdsShowComplete(String placementId, UnityAds.UnityAdsShowCompletionState state) {
                    mainHandler.post(() -> {
                        unityAdShowing = false;
                        String reqId = activeAdRequestId != null ? activeAdRequestId : requestId;
                        activeAdRequestId = null;
                        String status = (state == UnityAds.UnityAdsShowCompletionState.COMPLETED)
                            ? "completed"
                            : "skipped";
                        dispatchUnityAdEvent(reqId, status, state != null ? state.name() : "COMPLETED");
                        if (!isVpnOrDnsActive()) {
                            loadUnityRewardedAd();
                        }
                    });
                }

                @Override
                public void onUnityAdsShowFailure(
                    String placementId,
                    UnityAds.UnityAdsShowError error,
                    String message
                ) {
                    mainHandler.post(() -> {
                        unityAdShowing = false;
                        String reqId = activeAdRequestId != null ? activeAdRequestId : requestId;
                        activeAdRequestId = null;
                        Log.w(TAG, "Unity Ad show failure [" + error + "]: " + message);
                        dispatchUnityAdEvent(reqId, "failed", message != null ? message : "show_failed");
                        if (!isVpnOrDnsActive()) {
                            loadUnityRewardedAd();
                        }
                    });
                }
            });
        } catch (Exception e) {
            unityAdShowing = false;
            activeAdRequestId = null;
            Log.w(TAG, "Unity Ad show exception", e);
            dispatchUnityAdEvent(requestId, "failed", "show_exception");
        }
    }

    private void cancelAdTimeout() {
        if (adWaitTimeoutRunnable != null) {
            mainHandler.removeCallbacks(adWaitTimeoutRunnable);
            adWaitTimeoutRunnable = null;
        }
    }

    private void dispatchUnityAdEvent(final String requestId, final String status, final String detail) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        webView.post(() -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("requestId", requestId);
                payload.put("status", status);
                payload.put("detail", detail == null ? "" : detail);
                String js = "window.dispatchEvent(new CustomEvent('unityAdResult',{detail:" + payload.toString() + "}));";
                webView.evaluateJavascript(js, null);
            } catch (Exception e) {
                Log.w(TAG, "Failed dispatching unityAdResult", e);
            }
        });
    }

    private void dispatchSecurityStateToWeb(final boolean blocked, final String reason) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        webView.post(() -> {
            try {
                JSONObject payload = new JSONObject();
                payload.put("blocked", blocked);
                payload.put("reason", reason == null ? "" : reason);
                String js = "window.dispatchEvent(new CustomEvent('androidSecurityState',{detail:" + payload.toString() + "}));";
                webView.evaluateJavascript(js, null);
            } catch (Exception ignored) {
                // ignore
            }
        });
    }

    private class UnityAdsBridge {
        @JavascriptInterface
        public boolean isSdkInitialized() {
            return unitySdkInitialized;
        }

        @JavascriptInterface
        public boolean isAdReady() {
            return unityAdLoaded && !isVpnOrDnsActive();
        }

        @JavascriptInterface
        public void loadRewardedAd() {
            mainHandler.post(() -> {
                if (!isVpnOrDnsActive()) {
                    loadUnityRewardedAd();
                }
            });
        }

        @JavascriptInterface
        public void showRewardedAd(final String requestId) {
            mainHandler.post(() -> {
                if (isVpnOrDnsActive()) {
                    dispatchUnityAdEvent(requestId, "blocked", getSecurityBlockReason());
                    return;
                }

                if (unityAdShowing || pendingAdRequestId != null) {
                    dispatchUnityAdEvent(requestId, "failed", "busy");
                    return;
                }

                if (unityAdLoaded) {
                    presentUnityRewardedAd(requestId);
                    return;
                }

                // Fail fast so WebView never stalls or shows a blank screen while loading
                dispatchUnityAdEvent(requestId, "failed", "not_ready");
                loadUnityRewardedAd();
            });
        }
    }

    private class AndroidSecurityBridge {
        @JavascriptInterface
        public boolean isVpnOrDnsActive() {
            return MainActivity.this.isVpnOrDnsActive();
        }

        @JavascriptInterface
        public String getSecurityBlockReason() {
            return MainActivity.this.getSecurityBlockReason();
        }

        @JavascriptInterface
        public void openNetworkSettings() {
            mainHandler.post(() -> {
                try {
                    Intent intent = new Intent(Settings.ACTION_WIRELESS_SETTINGS);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception e) {
                    try {
                        Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                        fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(fallback);
                    } catch (Exception ignored) {
                        // ignore
                    }
                }
            });
        }

        @JavascriptInterface
        public boolean openUpiUrl(final String upiUri) {
            if (upiUri == null || !upiUri.startsWith("upi://pay")) {
                return false;
            }
            try {
                Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(upiUri));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
                return true;
            } catch (ActivityNotFoundException e) {
                return false;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void exitApp() {
            mainHandler.post(() -> {
                try {
                    finishAffinity();
                } catch (Exception e) {
                    finish();
                }
            });
        }
    }

    // =====================================================================
    // System Bars & Soft Keyboard Insets Bridge
    // =====================================================================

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
            window.setNavigationBarColor(Color.parseColor(navHex));

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.setStatusBarContrastEnforced(false);
                window.setNavigationBarContrastEnforced(false);
            }

            View decorView = window.getDecorView();
            if (decorView != null) {
                decorView.setBackgroundColor(statusColor);
            }

            if (rootContentView != null) {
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
