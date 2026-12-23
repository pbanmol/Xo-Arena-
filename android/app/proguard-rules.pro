# Unity Ads SDK & Gateway Protocol Keep Rules
-keep class com.unity3d.ads.** { *; }
-keep class com.unity3d.services.** { *; }
-keep public class gatewayprotocol.v1.** { *; }
-keepattributes SourceFile,LineNumberTable
-keepattributes JavascriptInterface
-keepattributes *Annotation*
-keep class androidx.work.Worker { *; }
-dontwarn com.unity3d.ads.**
-dontwarn org.springframework.**

# Protect MainActivity WebView JavascriptInterface Bridges
-keepclassmembers class com.xoarena.game.MainActivity$* {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.xoarena.game.MainActivity$UnityAdsBridge { *; }
-keep class com.xoarena.game.MainActivity$AndroidSecurityBridge { *; }
-keep class com.xoarena.game.MainActivity$SystemBarThemeBridge { *; }
