<div align="center">

<img src=".github/assets/banner.svg" alt="LifeSuite — your day, beautifully organized, offline-first" width="100%" />

<br/>

**An offline-first workspace for your routines, tasks, wishlist, focus, and an AI copilot — on Linux and Android, from one shared frontend.**

<br/>

[![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20Android-38bdf8?style=for-the-badge&labelColor=07111E)](#-install)
[![Version](https://img.shields.io/badge/release-1.2.2-818cf8?style=for-the-badge&labelColor=07111E)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-GPLv3-2dd4bf?style=for-the-badge&labelColor=07111E)](LICENSE)
[![Offline first](https://img.shields.io/badge/offline-first-fbbf24?style=for-the-badge&labelColor=07111E)](#-privacy--your-data)

<br/>

[**Features**](#-features) · [**Themes**](#-seven-themes) · [**Install**](#-install) · [**Tech**](#-built-with) · [**Privacy**](#-privacy--your-data)

</div>

---

## ✨ Why LifeSuite

LifeSuite is one polished frontend that runs two ways: a native **PyQt6 WebEngine** desktop app on Linux, and the same responsive UI wrapped in a native **WebView** on Android. It keeps your day in one place — a daily program with alarms, a task tracker that rolls over on its own, a wishlist, a focus timer, and a copilot that works fully offline — and it keeps **your data on your device** by default.

No accounts required. No cloud lock-in. Just your life, organized — and it looks the part.

---

## 🚀 Features

|  | |
|---|---|
| 🗓️ **Daily Program** | Timed routines with progress goals, alarms, explicit "failed" states, and saved outcome history. |
| ✅ **Task Tracker** | Active / completed / failed states, daily recurrence, and automatic next-day rollover. |
| 🎯 **Custom Goals** | Your own routine categories with measurable daily or weekly targets. |
| 🛍️ **Wishlist** | Track things you want with store, price, and link — right next to a productivity dashboard. |
| 🤖 **Copilot** | An offline assistant built in, with optional OpenAI or DeepSeek integration when you want it. |
| 🔔 **Notification Center** | LifeSuite-designed banners and a notification history — plus Android alert overlays. |
| 📱 **Truly Responsive** | A phone layout with keyboard-aware copilot chat, from the exact same codebase. |
| 🎨 **Seven Themes** | Live rain, aurora, and particle effects with animated coastal and forest wallpapers. |
| 💾 **Durable Data** | Local storage and copilot history survive normal app updates, with granular delete controls. |

---

## 🎨 Seven Themes

Switch the whole app's mood from Settings — accents, wallpapers, weather effects, and even the Android launcher icon adapt.

<div align="center">

`🌧️ Rain`  ·  `🌌 Aurora`  ·  `🔮 Twilight`  ·  `🔥 Ember`  ·  `🌿 Nature`  ·  `🏖️ Beach`  ·  `⬛ Graphite`

<table>
  <tr>
    <td align="center" width="50%">
      <img src="frontend/assets/nature-wallpaper.png" alt="Nature theme" width="100%"/><br/>
      <sub><b>🌿 Nature</b> — animated forest, deep green accents</sub>
    </td>
    <td align="center" width="50%">
      <img src="frontend/assets/beach-wallpaper.png" alt="Beach theme" width="100%"/><br/>
      <sub><b>🏖️ Beach</b> — coastal wallpaper with sea-mist particles</sub>
    </td>
  </tr>
</table>

</div>

---

## 📦 Install

### 🐧 Linux

> Requires **Python 3.11+** and Qt WebEngine runtime support.

```bash
git clone https://github.com/Batu884/LifeSuite.git
cd LifeSuite
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
./run.sh
```

The local frontend and sync API are served on port **5050** when available.

<details>
<summary>🤖 <b>Android build</b></summary>

<br/>

Open `android-app` in Android Studio and build the debug APK, or use an installed JDK 17 and Android SDK:

```bash
cd android-app
JAVA_HOME=/path/to/jdk17 ANDROID_HOME=/path/to/android-sdk ./gradlew assembleDebug
```

The APK is written to `android-app/app/build/outputs/apk/debug/app-debug.apk` (excluded from Git).

Android data survives an APK installed over an existing version; uninstalling or clearing storage removes phone-local data. On Android 13+, LifeSuite requests notification permission. Custom alert cards above other apps also require **Display over other apps** (Settings → Android Alerts); without it, Android falls back to a normal high-priority reminder.

</details>

---

## 🛠️ Built with

![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white&labelColor=07111E)
![PyQt6](https://img.shields.io/badge/PyQt6-WebEngine-41CD52?style=flat-square&logo=qt&logoColor=white&labelColor=07111E)
![Android](https://img.shields.io/badge/Android-WebView-3DDC84?style=flat-square&logo=android&logoColor=white&labelColor=07111E)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?style=flat-square&logo=javascript&logoColor=black&labelColor=07111E)
![PWA](https://img.shields.io/badge/PWA-service%20worker-5A0FC8?style=flat-square&logo=pwa&logoColor=white&labelColor=07111E)

A deliberately dependency-light stack: one HTML/CSS/JavaScript frontend, a Python shell and storage API on Linux, and a thin native WebView wrapper on Android. No frameworks, no build step for the UI.

```
├── app.py            Linux shell, storage API, alarm scheduler, local server
├── frontend/         Shared HTML, CSS, JavaScript, service worker, theme artwork
├── android-app/      Native Android WebView wrapper + packaged frontend
├── run.sh            Linux launcher
└── build_apk.sh      Optional Android toolchain bootstrap + build helper
```

---

## 🔒 Privacy & your data

LifeSuite is **offline-first and yours**. Personal information lives in `data.json` on Linux and in private app storage on Android — `data.json` is Git-ignored and should never be committed, since it can hold your routines and any AI API keys.

```bash
cp data.example.json data.json   # start with an empty local data file
```

Cloud AI is entirely optional. Routines, tasks, wishlist, and the offline copilot all work with no external account.

---

## 📄 License

LifeSuite is licensed under the **[GNU General Public License v3](LICENSE)**. Distributed modifications must remain GPL-compatible and provide corresponding source. Bundled component attribution lives in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<div align="center">
<br/>
<sub>Built with care for the people who like their life a little more organized — and a lot more beautiful.</sub>
</div>
