# Android ProGuard Rules for XO Arena (Capacitor + Firebase + Unity Ads + Local Notifications)

# Keep Capacitor & Cordova
-keep class com.getcapacitor.** { *; }
-keep class org.apache.cordova.** { *; }
-dontwarn org.apache.cordova.**

# Keep Firebase SDK
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.** { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**

# Keep Unity Ads SDK (v4.22.0)
-keep class com.unity3d.ads.** { *; }
-dontwarn com.unity3d.ads.**

# Keep Capacitor Local Notifications
-keep class com.capacitorjs.plugins.localnotifications.** { *; }
-dontwarn com.capacitorjs.plugins.localnotifications.**

# Keep WebView JavaScript Bridges
-keepclassmembers class * extends com.getcapacitor.BridgeActivity {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class com.xoarena.game.MainActivity$* {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.xoarena.game.** { *; }

# General optimizations
-optimizations !code/simplification/arithmetic,!code/simplification/cast,!field/*,!class/merging/*
-dontwarn sun.misc.Unsafe
-dontwarn okio.**
-dontwarn org.apache.**
-dontwarn javax.annotation.**
