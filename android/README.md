# TeleToDrive Android (Kotlin + JS Hybrid)

- **App Name:** TeleToDrive
- **Package Name:** `com.teletodrive.app`
- **Developer:** Muhammed Omor ([https://omor.is-a.dev](https://omor.is-a.dev))

## Architecture
- **Native Shell (`android/`):** Kotlin + Material 3 + AndroidX WebKit (`MainActivity.kt`, `AppConfig.kt`)
  - Secure HTTPS-only WebView (`allowFileAccess = false`, `MIXED_CONTENT_NEVER_ALLOW`)
  - Multi-file upload chooser (`onShowFileChooser`)
  - Native downloads via `DownloadManager` with session cookies
  - Chrome Custom Tabs for external links (`https://omor.is-a.dev`, `https://my.telegram.org`)
  - JavaScript bridge (`TeleToDriveNative`) for native share sheet, haptics, server URL configuration, and developer dialog
  - Hardware/gesture back button synced with in-app previews, bottom sheets, and folder navigation
- **Web/JS App (`renderer/`):** Mobile-first PWA interface + Express multi-user Telegram backend (`server.js`).

## Build the APK
### Option 1: Android Studio
1. Open the `android/` folder in Android Studio.
2. Wait for Gradle Sync to finish.
3. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

### Option 2: GitHub Actions (No local Android Studio needed)
Push this repository to GitHub and run the **Build Android APK** workflow from the **Actions** tab to download `TeleToDrive-debug-apk`.
