# 📱 LifeSuite Android Compilation Instructions

This folder contains a native, standalone Android project for LifeSuite. It packages the HTML/CSS/JS frontend inside the application's offline local assets, making it run fullscreen like a real desktop program without any browser address bars or menus.

---

## 🛠️ Step-by-Step Compilation Guide (Using Android Studio)

Android Studio is free, cross-platform (works on Windows, Mac, and Linux), and contains automatic dependency and SDK installers, making it the easiest way to compile the APK:

1. **Install Android Studio**:
   - Download and install it on your PC (or your friend's PC) from [developer.android.com/studio](https://developer.android.com/studio).
2. **Open the Project**:
   - Launch Android Studio.
   - Click **Open** (or *File -> Open*).
   - Select the `android-app` folder inside your cloned LifeSuite directory.
3. **Wait for Initial Sync**:
   - Android Studio will load the project files and automatically download Java, Gradle, and the necessary Android SDK tools in the background. (This takes about 2-3 minutes).
4. **Compile the APK**:
   - In the top menu, go to: **Build -> Build Bundle(s) / APK(s) -> Build APK(s)**.
5. **Get the APK File**:
   - Once the build succeeds, a popup notification will appear at the bottom right. Click **Locate**.
   - Your compiled installer file `app-debug.apk` will be opened in your file manager! Send this file to your friend to install!

---

## 🔄 How Syncing and Updates Work

- **UI Updates**: Because the HTML/CSS/JS assets are packaged inside the APK, they load instantly offline on the phone. If you make massive changes to the frontend styles/animations on your PC and want to push them to your friend, they will need a re-compiled APK (or use the PWA/browser link which updates live).
- **Data Syncing**: When you open the app on the phone, go to **Settings ➔ Mobile Remote Sync** and paste your PC's active public tunnel link (e.g. `https://xxxx.lhr.life`). The app will pull and sync your tasks, routines, and progress directly from your PC server in real-time, polling for updates every 5 seconds!
