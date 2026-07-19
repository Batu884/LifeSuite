# LifeSuite

LifeSuite is an offline-first routine, task, wishlist, focus, and AI workspace for Linux and Android. The Linux application uses PyQt6 WebEngine; the Android application packages the same responsive frontend in a native WebView.

Current release: **1.2.2**

## Features

- Daily Program with routines, progress goals, alarms, explicit failures, and saved outcome history
- Task Tracker with active, completed, and failed states, daily recurrence, and automatic rollover
- Custom routine categories and measurable daily or weekly goals
- Wishlist and productivity dashboard
- Offline Copilot plus optional OpenAI or DeepSeek integration
- Durable local data and Copilot history across normal application updates
- Separate controls for deleting Copilot chat, outcome memory, or all LifeSuite data
- LifeSuite-designed notification banners and notification center
- Responsive phone layout with keyboard-aware Copilot chat
- Rain, Aurora, Twilight, Ember, Nature, Beach, and Graphite theme systems
- Animated coastal and forest wallpapers, professional rain and particle effects, and a restrained first-run intro
- Android adaptive launcher icons and permission-based LifeSuite alert overlays

## Privacy

LifeSuite stores personal information in `data.json` on Linux and private application storage on Android. `data.json` is ignored by Git and must never be committed because it can contain personal routines and AI API keys.

Create an empty local data file when needed:

```bash
cp data.example.json data.json
```

Cloud AI is optional. The application works with local routines, tasks, wishlist items, and the offline Copilot without an external account.

## Linux Setup

Requirements: Python 3.11 or newer and Qt WebEngine runtime support.

```bash
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
./run.sh
```

The local frontend and sync API are served on port `5050` when available.

## Android Build

Open `android-app` in Android Studio and build the debug APK, or use an installed JDK 17 and Android SDK:

```bash
cd android-app
JAVA_HOME=/path/to/jdk17 ANDROID_HOME=/path/to/android-sdk ./gradlew assembleDebug
```

The resulting APK is written to `android-app/app/build/outputs/apk/debug/app-debug.apk` and is intentionally excluded from Git.

Android data survives an APK installed over an existing version. Uninstalling the app or clearing its storage removes phone-local data.

On Android 13 and newer, LifeSuite requests notification permission. Custom alert cards above other apps additionally require enabling **Display over other apps** from Settings > Android Alerts. Without overlay permission, Android uses the normal high-priority reminder fallback.

## Project Layout

- `app.py`: Linux shell, storage API, alarm scheduler, and local server
- `frontend/`: shared HTML, CSS, JavaScript, service worker, and theme artwork
- `android-app/`: native Android WebView wrapper and packaged frontend assets
- `run.sh`: Linux launcher
- `build_apk.sh`: optional Android toolchain bootstrap and build helper

## License

LifeSuite is licensed under the [GNU General Public License version 3](LICENSE). Distributed modifications must remain GPL-compatible and provide corresponding source as required by the license. Bundled component attribution is documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
