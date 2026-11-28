#!/usr/bin/env bash
set -euo pipefail
mkdir -p /tmp/emaus-smoke
trap 'adb logcat -d > /tmp/emaus-smoke/logcat.txt || true; cp /tmp/emaus-metro.log /tmp/emaus-smoke/metro.log 2>/dev/null || true' EXIT
APK=apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
test -f "$APK"
adb install "$APK"
adb shell pm path com.caminoemaus.emaus
adb reverse tcp:8081 tcp:8081
(cd apps/mobile && npx expo start --dev-client --localhost > /tmp/emaus-metro.log 2>&1) &
for i in $(seq 1 60); do
 if curl -fsS http://localhost:8081/status | grep -q running; then break; fi
 sleep 2
done
curl -fsS http://localhost:8081/status | grep -q running
adb shell am start -a android.intent.action.VIEW -d "emaus://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081" com.caminoemaus.emaus
for i in $(seq 1 60); do
 adb shell uiautomator dump /sdcard/emaus-ui.xml >/dev/null 2>&1 || true
 adb pull /sdcard/emaus-ui.xml /tmp/emaus-smoke/ui.xml >/dev/null 2>&1 || true
 if grep -q "Comenzar mi camino" /tmp/emaus-smoke/ui.xml 2>/dev/null; then break; fi
 sleep 3
done
adb exec-out screencap -p > /tmp/emaus-smoke/welcome.png
grep -q "Comenzar mi camino" /tmp/emaus-smoke/ui.xml
