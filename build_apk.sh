#!/bin/bash
set -e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID_PROJECT="$PROJECT_ROOT/android-app"

echo "=============================================="
echo "🚀 Starting LifeSuite APK Builder"
echo "=============================================="

# 1. Download and Setup Portable JDK 17 (to bypass Java 25 compatibility bugs)
export JAVA_HOME=$HOME/android-jdk17
if [ ! -d "$JAVA_HOME" ]; then
    echo "📥 Downloading portable JDK 17 (Adoptium)..."
    wget -q --show-progress "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse?project=jdk" -O /tmp/jdk17.tar.gz
    
    echo "📂 Extracting portable JDK 17..."
    mkdir -p "$JAVA_HOME"
    tar -xzf /tmp/jdk17.tar.gz -C "$JAVA_HOME" --strip-components=1
    rm -f /tmp/jdk17.tar.gz
    echo "✅ JDK 17 setup complete."
else
    echo "✅ Portable JDK 17 already exists."
fi

export PATH=$JAVA_HOME/bin:$PATH

# Verify correct Java version is active for this session
echo "☕ Checking Java compiler version:"
java -version

# 2. Setup Gradle Wrapper
echo "🔧 Setting up self-contained Gradle Wrapper (v8.0)..."
mkdir -p "$ANDROID_PROJECT/gradle/wrapper"

cat << 'EOF' > "$ANDROID_PROJECT/gradle/wrapper/gradle-wrapper.properties"
distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\://services.gradle.org/distributions/gradle-8.0-bin.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
EOF

# Download wrapper binaries
echo "📥 Fetching Gradle launcher..."
wget -q https://raw.githubusercontent.com/gradle/gradle/master/gradle/wrapper/gradle-wrapper.jar -O "$ANDROID_PROJECT/gradle/wrapper/gradle-wrapper.jar"
wget -q https://raw.githubusercontent.com/gradle/gradle/master/gradlew -O "$ANDROID_PROJECT/gradlew"
chmod +x "$ANDROID_PROJECT/gradlew"

# 3. Download and Setup Android SDK
export ANDROID_HOME=$HOME/android-sdk
if [ ! -d "$ANDROID_HOME" ]; then
    echo "📥 Downloading Android command line tools..."
    mkdir -p "$ANDROID_HOME/cmdline-tools"
    wget -q https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -O /tmp/cmdline.zip
    
    echo "📂 Extracting SDK tools..."
    unzip -q /tmp/cmdline.zip -d "$ANDROID_HOME/cmdline-tools"
    mv "$ANDROID_HOME/cmdline-tools/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
    rm -f /tmp/cmdline.zip
else
    echo "✅ Android SDK folder already exists."
fi

export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

# 4. Accept Licenses
echo "✍️ Accepting Android SDK licenses..."
yes | sdkmanager --licenses > /dev/null 2>&1 || true

# 5. Install Platforms and Build Tools
echo "📥 Installing Android platform 34 and build-tools..."
sdkmanager "platform-tools" "platforms;android-34" "build-tools;34.0.0" > /dev/null

# 6. Compile Project
echo "🛠️ Compiling APK using Gradle Wrapper..."
cd "$ANDROID_PROJECT"
./gradlew assembleDebug

echo "=============================================="
echo "🎉 APK compiled successfully!"
echo "📍 APK Location: $ANDROID_PROJECT/app/build/outputs/apk/debug/app-debug.apk"
echo "=============================================="
