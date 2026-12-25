# Android ProGuard / R8 Rules for Xo Arena (Capacitor + Firebase + Unity Ads + Local Notifications)

-ignorewarnings

# Preserve metadata & JS bridge annotations
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,Exceptions,JavascriptInterface
-keepattributes SourceFile,LineNumberTable

# Keep Capacitor & Cordova
-keep class com.getcapacitor.** { *; }
-keep class * extends com.getcapacitor.Plugin { *; }
-keep class org.apache.cordova.** { *; }
-dontwarn com.getcapacitor.**
-dontwarn org.apache.cordova.**

# Keep Capacitor Local Notifications
-keep class com.capacitorjs.plugins.localnotifications.** { *; }
-dontwarn com.capacitorjs.plugins.localnotifications.**

# Keep Firebase & Google Play Services SDK
-keep class com.google.firebase.** { *; }
-keep class com.google.android.gms.** { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**

# Keep Unity Ads SDK (v4.22.0) & Gateway Protocol
-keep class com.unity3d.ads.** { *; }
-keep class com.unity3d.services.** { *; }
-keep public class gatewayprotocol.v1.** { *; }
-keep class com.google.protobuf.** { *; }
-dontwarn com.unity3d.ads.**
-dontwarn com.unity3d.services.**
-dontwarn gatewayprotocol.v1.**
-dontwarn com.google.protobuf.**

# Keep AndroidX WorkManager (referenced reflectively by Unity Ads)
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class * extends androidx.work.ListenableWorker { <init>(android.content.Context, androidx.work.WorkerParameters); }
-keep class * extends androidx.work.InputMerger { <init>(); }
-dontwarn androidx.work.**

# Keep WebView JavaScript Bridges & App Package
-keepclassmembers class * extends com.getcapacitor.BridgeActivity {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class com.xoarena.game.** {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.xoarena.game.** { *; }

# Keep Kotlin / Coroutines / Networking optional references quiet
-dontwarn kotlin.**
-dontwarn kotlinx.**
-dontwarn org.jetbrains.**
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn retrofit2.**
-dontwarn org.apache.**
-dontwarn javax.annotation.**
-dontwarn sun.misc.Unsafe
-dontwarn android.webkit.**
-dontwarn androidx.**

# General optimizations
-optimizations !code/simplification/arithmetic,!code/simplification/cast,!field/*,!class/merging/*
