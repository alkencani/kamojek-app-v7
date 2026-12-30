# ProGuard / R8 rules untuk KamOjek (Capacitor 7 + WebView + Plugins)

# Pertahankan anotasi, signature, dan inner class untuk refleksi bridge Capacitor & WebView
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Jangan hapus method bridge JS-to-Native (@JavascriptInterface)
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Pertahankan seluruh plugin Capacitor (@CapacitorPlugin, @PluginMethod, PermissionCallback, ActivityCallback)
-keep class * extends com.getcapacitor.Plugin {
    <init>(...);
    *;
}
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    <init>(...);
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.Permission <methods>;
    @com.getcapacitor.PluginMethod public <methods>;
}
-keep @com.getcapacitor.NativePlugin public class * {
    <init>(...);
    @com.getcapacitor.PluginMethod public <methods>;
}
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
}
-keep class * extends com.getcapacitor.BridgeActivity
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.plugins.** { *; }

# Pertahankan class aplikasi KamOjek dan plugin Cordova bila direferensikan oleh Capacitor bridge
-keep class com.kamojek.app.** { *; }
-keep class org.apache.cordova.** { *; }

# Pertahankan Parcelable, Enum, dan class R resource yang diakses via reflection oleh AndroidX/Capacitor
-keepclassmembers class * implements android.os.Parcelable {
    public static final ** CREATOR;
}
-keepclassmembers enum * {
    public static **[] values();
    public static ** valueOf(java.lang.String);
}
-keepclassmembers class **.R$* {
    public static <fields>;
}

# Abaikan warning library opsional saat shrinking R8
-dontwarn org.apache.cordova.**
-dontwarn com.google.errorprone.annotations.**
-dontwarn javax.annotation.**

# Hapus log debug/verbose pada build release untuk mengecilkan bytecode DEX
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
}
