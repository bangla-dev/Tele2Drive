# TeleToDrive

**Package Name:** `com.teletodrive.app`  
**Version:** `1.0.0`  
**Developer:** Muhammed Omor — [https://omor.is-a.dev](https://omor.is-a.dev)

TeleToDrive turns any user's own Telegram account into a private, mobile-first cloud drive powered by their own Telegram API credentials (`api_id` and `api_hash` from [my.telegram.org](https://my.telegram.org)). Every user gets an isolated encrypted workspace, optional AES-256-CTR file encryption, chunked large-file mobile uploads, streaming media previews, and a ready-to-build Kotlin Android project.

---

## How It Works on Mobile

```text
[TeleToDrive Android App (Kotlin) / Mobile PWA]
              │  HTTPS (HttpOnly session cookie + CSRF guard)
              ▼
[Node.js Express Backend (server.js)]
   • Isolated workspace per user (.teletodrive-data/workspaces/<48-hex-id>/)
   • 4 MB chunked streaming uploads with automatic retry & cancel
   • HTTP Range streaming previews (video/audio seeking, images, PDF, text)
   • Optional AES-256-CTR encryption & index backup
              │  MTProto (GramJS) using each user's own api_id & api_hash
              ▼
[User's Own Private Telegram Channel: "TeleToDrive"]
   • Files > 1.9 GB are split automatically into Telegram parts
   • Top-level folders mirror private Telegram channels
```

---

## Key Features

- **Bring Your Own API Key:** No hardcoded keys. Every user enters their own free `api_id` and `api_hash` from `my.telegram.org` and signs in via **QR Code** or **Phone Number + 2FA**.
- **Full Mobile File Explorer:** Breadcrumb navigation, global search, category filters (Photos, Videos, Music, Docs, Archives, Apps), sorting, grid/list toggle, multi-select bulk delete, rename, move, copy, share, and download.
- **Chunked Mobile Uploads (> 4 MB):** Files larger than 4 MB automatically stream in **4 MB chunks** with up to 3 automatic retries, byte-offset recovery, live progress, and cancel support — avoiding reverse-proxy body limits and flaky mobile networks.
- **Media Previews:** In-app streaming viewer for images, videos (with fullscreen playback in Android), audio, PDFs, and text/code files. Unsafe active web types (`.html`, `.svg`, `.js`, `.xml`) are always forced as downloads with `X-Content-Type-Options: nosniff`.
- **Optional AES-256 Encryption:** Encrypt uploads before they leave for Telegram using a password-protected vault synced inside the channel index.
- **Telegram Sync & Channel Folders:** Index files from existing Telegram chats without re-uploading, configure automatic sync schedules, and mirror private Telegram channels as top-level folders.
- **Developer Section:** Includes **Muhammed Omor** and a direct **Developer Portfolio** button linking to [`https://omor.is-a.dev`](https://omor.is-a.dev) in Settings, the sign-in screen, offline page, and native Android dialogs.

---

## Project Structure

```text
.
├── android/                  # Native Kotlin Android project (com.teletodrive.app)
│   ├── app/
│   │   ├── build.gradle.kts  # compileSdk 35, minSdk 24, optional env-based signing
│   │   └── src/main/
│   │       ├── AndroidManifest.xml
│   │       ├── assets/offline.html
│   │       ├── java/com/teletodrive/app/
│   │       │   ├── AppConfig.kt
│   │       │   └── MainActivity.kt
│   │       └── res/          # Adaptive icons, mipmaps, layout, dark theme, XML rules
│   ├── gradle/wrapper/gradle-wrapper.properties
│   └── README.md
├── assets/                   # App icons (PNG, maskable, Apple touch, ICO)
├── renderer/                 # Mobile-first PWA frontend (index.html, style.css, app.js, web-api.js, sw.js)
├── src/                      # Core Telegram / sync / folder / encryption / index engine
├── server.js                 # Multi-user Express server & REST/chunked-upload API
├── capacitor.config.json     # Optional Capacitor metadata (com.teletodrive.app)
├── .env.example              # Environment variable template (no secrets)
└── package.json
```

---

## Running the Backend Server

### Requirements
- Node.js 18+ (tested with Node 20/22)
- Persistent disk recommended in production so `.teletodrive-data/` survives restarts (files remain safe in Telegram even if the disk resets).

### Environment Variables
Copy `.env.example` to `.env`:

| Variable | Description | Default |
|---|---|---|
| `PORT` | HTTP server port | `3000` |
| `TELETODRIVE_DATA_DIR` | Directory for encrypted user workspaces | `./.teletodrive-data` |
| `TELEDISCO_API_ID` | Optional server default API ID (leave blank for BYO-key mode) | *(empty)* |
| `TELEDISCO_API_HASH` | Optional server default API Hash (leave blank for BYO-key mode) | *(empty)* |

### Commands
```bash
npm install
npm start          # Starts TeleToDrive server on http://0.0.0.0:3000
npm run lint       # Syntax check across server, renderer, and core modules
```

### Installing as a PWA (Android / iOS)
Open the HTTPS server URL in Chrome (Android) or Safari (iOS) and tap **Install** / **Add to Home Screen**.

---

## Building the Android APK (`android/`)

This repository includes the full native **Kotlin + WebView/JS** Android project under `android/`. (No GitHub Actions workflow file is bundled so you can define your own.)

For complete build instructions, Gradle commands, optional `-PserverUrl=...` override, and release signing environment variables, see [`android/README.md`](android/README.md).

---

## Security Notes

- No Telegram `api_id`, `api_hash`, session strings, or encryption keys are hardcoded anywhere in the repo.
- Per-workspace secrets are encrypted at rest with AES-256-GCM (`chave-local.bin`, mode `0600`) and never returned to the browser.
- Mutating cookie-authenticated endpoints enforce CSRF protection (`X-Requested-With: TeleToDrive` / same-origin check).
- The Android app enforces HTTPS-only traffic (`usesCleartextTraffic="false"`), disables `allowFileAccess`, and opens external links (including `https://omor.is-a.dev` and `https://my.telegram.org`) in Chrome Custom Tabs.
- **Beta reminder:** Always keep separate backups of irreplaceable personal files outside Telegram.

---

## Credits

Built and customized as **TeleToDrive** (`com.teletodrive.app`) by **Muhammed Omor** — [https://omor.is-a.dev](https://omor.is-a.dev).  
Based on the open-source `Tele2Drive` / `Xerife TeleDisco` engine (see `LICENSE` and `LICENCA.txt`).
