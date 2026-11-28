#!/usr/bin/env bash
set -euo pipefail
mkdir -p /tmp/emaus-smoke
trap 'adb logcat -d > /tmp/emaus-smoke/logcat.txt || true' EXIT
APK=apps/mobile/android/app/build/outputs/apk/release/app-release.apk
test -f "$APK"
adb install "$APK"
adb shell pm path com.caminoemaus.emaus
adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n com.caminoemaus.emaus/.MainActivity
for i in $(seq 1 60); do
 adb shell uiautomator dump /sdcard/emaus-ui.xml >/dev/null 2>&1 || true
 adb pull /sdcard/emaus-ui.xml /tmp/emaus-smoke/ui.xml >/dev/null 2>&1 || true
 if grep -q "Comenzar mi camino" /tmp/emaus-smoke/ui.xml 2>/dev/null; then break; fi
 sleep 3
done
adb exec-out screencap -p > /tmp/emaus-smoke/welcome.png
grep -q "Comenzar mi camino" /tmp/emaus-smoke/ui.xml
