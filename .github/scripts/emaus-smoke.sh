#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C.UTF-8
E=/tmp/emaus-smoke
mkdir -p "$E"
# Never target a physical device or an existing personal installation.
SERIAL=$(adb devices | awk '$1 ~ /^emulator-[0-9]+$/ && $2 == "device" {print $1}')
[[ "$SERIAL" =~ ^emulator-[0-9]+$ ]]
export ANDROID_SERIAL="$SERIAL"
PKG=com.caminoemaus.emaus
trap 'adb logcat -d > "$E/logcat.txt" || true' EXIT
APK=apps/mobile/android/app/build/outputs/apk/release/app-release.apk
test -f "$APK"
if adb shell pm path "$PKG" | grep -q '^package:'; then
  echo "Expected fresh isolated emulator; refusing to replace existing app" >&2
  exit 1
fi
adb install "$APK"
adb shell pm path "$PKG"
adb shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n "$PKG/.MainActivity"
dump() {
  rm -f "$E/ui.xml"
  adb shell uiautomator dump /sdcard/emaus-ui.xml >/dev/null 2>&1 &&
    adb pull /sdcard/emaus-ui.xml "$E/ui.xml" >/dev/null 2>&1
}
wait_text() {
  local label="$1" name="$2"
  for i in $(seq 1 45); do
    if dump && grep -Fq "$label" "$E/ui.xml"; then
      cp "$E/ui.xml" "$E/$name.xml"
      adb exec-out screencap -p > "$E/$name.png"
      echo "SCREEN_PASS=$name"
      return 0
    fi
    sleep 2
  done
  adb exec-out screencap -p > "$E/$name-failure.png" || true
  echo "SCREEN_FAIL=$name expected=$label" >&2
  return 1
}
tap_text() {
  local label="$1" xy
  for i in $(seq 1 8); do
    if dump && xy=$(python3 - "$E/ui.xml" "$label" <<'PY'
import sys, re, xml.etree.ElementTree as ET
root=ET.parse(sys.argv[1]).getroot()
label=sys.argv[2]
for n in root.iter('node'):
    if n.get('text') == label or n.get('content-desc') == label:
        a=list(map(int,re.findall(r'\d+',n.get('bounds',''))))
        if len(a)==4 and a[2]>a[0] and a[3]>a[1]:
            print((a[0]+a[2])//2,(a[1]+a[3])//2)
            sys.exit(0)
sys.exit(1)
PY
    ); then
      read -r x y <<< "$xy"
      adb shell input tap "$x" "$y"
      return 0
    fi
    # Scroll relative to the actual emulator resolution.
    read -r w h <<< "$(adb shell wm size | tail -1 | grep -oE '[0-9]+x[0-9]+' | tr x ' ')"
    adb shell input swipe "$((w/2))" "$((h*3/4))" "$((w/2))" "$((h/4))" 450
    sleep 1
  done
  echo "CONTROL_NOT_FOUND=$label" >&2
  return 1
}
wait_text "Comenzar mi camino" 01-welcome
tap_text "Comenzar mi camino"
wait_text "¿A quién estás extrañando?" 02-relationship
tap_text "Mamá"
wait_text "¿Cómo se llamaba?" 03-name
tap_text "Prefiero no escribirlo"
wait_text "¿Cuándo partió?" 04-date
tap_text "No recuerdo la fecha exacta"
wait_text "Cuéntanos un poquito más" 05-details
tap_text "Continuar"
wait_text "Cada duelo tiene su propio camino." 06-thanks
tap_text "Continuar"
wait_text "¿Cómo está tu corazón hoy?" 07-emotion
tap_text "Estoy triste"
wait_text "Esa persona fue importante para ti." 08-finish
tap_text "Comenzar"
wait_text "Hoy caminamos contigo." 09-today
# Verify persistence across a cold app launch.
adb shell am force-stop "$PKG"
adb shell am start -W -n "$PKG/.MainActivity"
wait_text "Hoy caminamos contigo." 10-today-reopened
echo 'ONBOARDING_AND_PERSISTENCE=PASS'
