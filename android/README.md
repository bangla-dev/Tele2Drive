# TeleToDrive Android Project (`com.teletodrive.app`)

Native Kotlin + Material 3 Android host for **TeleToDrive**, developed by **Muhammed Omor** ([https://omor.is-a.dev](https://omor.is-a.dev)).

---

## What Is Included

- **Package / App ID:** `com.teletodrive.app`
- **App Name:** `TeleToDrive`
- **SDK Targets:** `minSdk = 24` (Android 7.0+), `targetSdk = 35`, `compileSdk = 35`, Java/Kotlin 17
- **Kotlin Source:**
  - `AppConfig.kt` — App metadata, developer portfolio URL (`https://omor.is-a.dev`), strict HTTPS URL validation, and build-time `BUILD_SERVER_URL` override.
  - `MainActivity.kt` — Edge-to-edge layout with IME keyboard insets, pull-to-refresh, multi-file upload chooser (`onShowFileChooser`), fullscreen video playback (`onShowCustomView` / `onHideCustomView`), `DownloadManager` downloads with session cookies, Chrome Custom Tabs for external links, predictive back navigation synced with JS (`window.__ttdHandleBack`), and the `TeleToDriveNative` JS bridge.
- **Resources & Assets:**
  - Adaptive icons (`mipmap-anydpi-v26/ic_launcher.xml`, `ic_launcher_round.xml`, `ic_launcher_background.xml`, and foreground/legacy PNGs across `mdpi`–`xxxhdpi`).
  - Branded dark offline page (`assets/offline.html` + `assets/icon.png`) with Retry, Server URL settings, and Developer Portfolio button.
  - Security XML configs: `network_security_config.xml` (HTTPS-only), `backup_rules.xml`, and `data_extraction_rules.xml`.
  - Gradle config: `build.gradle.kts`, `settings.gradle.kts`, `gradle.properties`, `app/build.gradle.kts`, `app/proguard-rules.pro`, and `gradle/wrapper/gradle-wrapper.properties` (Gradle 8.9).

---

## How to Build the APK

### Option 1: Build with Android Studio
1. Open the **`android/`** directory in Android Studio (Koala / Ladybug or newer).
2. Let Gradle Sync download dependencies automatically (JDK 17 and Android SDK 35 required).
3. Select **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Find the generated APK at:
   `android/app/build/outputs/apk/debug/app-debug.apk`

### Option 2: Build with Gradle CLI / Your Own CI Workflow
Because no `.github/workflows/` file is bundled, run these commands inside `android/` in your own CI pipeline (with **JDK 17**, **Android SDK 35**, and **Gradle 8.9**):

```bash
cd android

# Debug APK (uses default server URL)
gradle assembleDebug --no-daemon

# Debug APK pointing directly to your own hosted HTTPS TeleToDrive server
gradle assembleDebug --no-daemon -PserverUrl=https://your-teletodrive-server.com
```

### Optional: Generate Gradle Wrapper Locally
If you want to commit `gradlew`, `gradlew.bat`, and `gradle-wrapper.jar` in your repo, run once from inside `android/` on a machine with Gradle 8.9 installed:

```bash
gradle wrapper --gradle-version 8.9
```

### Optional: Signed Release APK
`android/app/build.gradle.kts` automatically signs `assembleRelease` when these environment variables are present (never hardcode secrets in files):

| Environment Variable | Purpose |
|---|---|
| `KEYSTORE_FILE` | Path to your `.jks` or `.keystore` file |
| `KEYSTORE_PASSWORD` | Keystore password |
| `KEY_ALIAS` | Key alias inside the keystore |
| `KEY_PASSWORD` | Key password |

Then run:
```bash
gradle assembleRelease --no-daemon -PserverUrl=https://your-teletodrive-server.com
```
Output: `android/app/build/outputs/apk/release/app-release.apk`

---

## Changing the Backend Server URL at Runtime

Users can also change the TeleToDrive HTTPS server URL directly inside the installed Android app:
- From **Settings → Android server URL**, or
- From the **Offline / Connection Error** screen → **Server URL**.

Only valid `https://` URLs are accepted.

---

## Developer

**Muhammed Omor**  
Portfolio: [https://omor.is-a.dev](https://omor.is-a.dev)
