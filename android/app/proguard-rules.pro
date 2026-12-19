# Keep JavaScript bridge methods intact when shrinking release builds
-keepclassmembers class com.teletodrive.app.MainActivity$TeleToDriveBridge {
    @android.webkit.JavascriptInterface <methods>;
}
