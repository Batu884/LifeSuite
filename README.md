<div align="center">

<img src=".github/assets/banner.svg" alt="LifeSuite" width="100%" />

<br/>

An offline-first workspace for routines, tasks, wishlist, focus, and an AI copilot — on Linux and Android, from one shared frontend.

[![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20Android-38bdf8?style=flat-square&labelColor=07111E)](#installation)
[![Release](https://img.shields.io/badge/release-1.4.1-818cf8?style=flat-square&labelColor=07111E)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-GPLv3-2dd4bf?style=flat-square&labelColor=07111E)](LICENSE)

[Overview](#overview) · [Features](#features) · [Themes](#themes) · [Installation](#installation) · [Architecture](#architecture) · [Privacy](#privacy)

</div>

---

## Overview

LifeSuite is a single frontend that runs two ways: a native PyQt6 WebEngine application on Linux, and the same responsive interface wrapped in a native WebView on Android. It brings a daily program, a task tracker, a wishlist, a focus timer, and an offline copilot into one workspace, and stores your data on your own device by default.

No account is required, and cloud services are optional.

## Features

- **Daily Program** — timed routines with progress goals, alarms, explicit failed states, and saved outcome history.
- **Task Tracker** — active, completed, and failed states, with daily recurrence and automatic next-day rollover.
- **Custom goals** — user-defined routine categories with measurable daily or weekly targets.
- **Wishlist** — items with store, price, and link, alongside a productivity dashboard.
- **Copilot** — a built-in offline assistant, with optional OpenAI or DeepSeek integration.
- **Notification center** — in-app notification banners and history, plus Android alert overlays.
- **Responsive layout** — a phone interface with keyboard-aware copilot chat, from the same codebase.
- **Durable data** — local data and copilot history persist across normal application updates, with granular delete controls.

## Themes

Seven themes are selectable from Settings. Each adjusts accents, wallpaper, weather effects, and the Android launcher icon.

Rain · Aurora · Twilight · Ember · Nature · Beach · Graphite

<table>
  <tr>
    <td align="center" width="50%">
      <img src="frontend/assets/nature-wallpaper.png" alt="Nature theme" width="100%"/><br/>
      <sub><b>Nature</b> — animated forest, deep green accents</sub>
    </td>
    <td align="center" width="50%">
      <img src="frontend/assets/beach-wallpaper.png" alt="Beach theme" width="100%"/><br/>
      <sub><b>Beach</b> — coastal wallpaper with sea-mist particles</sub>
    </td>
  </tr>
</table>

## Installation

### Linux

Requires Python 3.11 or newer and Qt WebEngine runtime support.

```bash
git clone https://github.com/Batu884/LifeSuite.git
cd LifeSuite
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
./run.sh
```

The local frontend and sync API are served on port `5050` when available.

### Android

Open `android-app` in Android Studio and build the debug APK, or build from the command line with a JDK 17 and Android SDK:

```bash
cd android-app
JAVA_HOME=/path/to/jdk17 ANDROID_HOME=/path/to/android-sdk ./gradlew assembleDebug
```

The APK is written to `android-app/app/build/outputs/apk/debug/app-debug.apk` and is excluded from Git. Android data survives an APK installed over an existing version; uninstalling or clearing storage removes phone-local data.

On Android 13 and newer, LifeSuite requests notification permission. Alert cards above other apps additionally require enabling **Display over other apps** in Settings; without it, Android falls back to a normal high-priority reminder.

## Architecture

One HTML, CSS, and JavaScript frontend drives both platforms. Linux adds a Python shell and storage API; Android adds a thin native WebView wrapper. The interface has no framework and no build step.

```
app.py            Linux shell, storage API, alarm scheduler, local server
frontend/         Shared HTML, CSS, JavaScript, service worker, theme artwork
android-app/      Native Android WebView wrapper and packaged frontend
run.sh            Linux launcher
build_apk.sh      Optional Android toolchain bootstrap and build helper
```

## Privacy

Personal data is stored in `data.json` on Linux and in private application storage on Android. `data.json` is Git-ignored and should never be committed, as it can contain personal routines and AI API keys.

```bash
cp data.example.json data.json   # start with an empty local data file
```

Cloud AI is optional. Routines, tasks, wishlist, and the offline copilot all work without an external account.

## License

LifeSuite is licensed under the [GNU General Public License v3](LICENSE). Distributed modifications must remain GPL-compatible and provide corresponding source. Bundled component attribution is documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
