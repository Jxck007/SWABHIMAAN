#!/usr/bin/env bash
set -euo pipefail
export ANDROID_USER_HOME="$RUNNER_TEMP/swabhimaan-android"
export ANDROID_EMULATOR_HOME="$ANDROID_USER_HOME"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
echo "ANDROID_USER_HOME=$ANDROID_USER_HOME" >> "$GITHUB_ENV"
echo "ANDROID_EMULATOR_HOME=$ANDROID_EMULATOR_HOME" >> "$GITHUB_ENV"
echo "ANDROID_AVD_HOME=$ANDROID_AVD_HOME" >> "$GITHUB_ENV"
test -e /dev/kvm
sudo chgrp "$(id -gn)" /dev/kvm
sudo chmod g+rw /dev/kvm
if ! ldconfig -p | grep 'libpulse.so.0' >/dev/null; then
  sudo apt-get update -qq
  sudo apt-get install -y --no-install-recommends libpulse0
fi
sdkmanager --sdk_root="$ANDROID_HOME" 'system-images;android-35;google_apis;x86_64'
echo no | avdmanager create avd --force --name swab-review \
  --package 'system-images;android-35;google_apis;x86_64' \
  --path "$ANDROID_AVD_HOME/swab-review.avd" --device pixel_6
test -s "$ANDROID_AVD_HOME/swab-review.ini"
test -s "$ANDROID_AVD_HOME/swab-review.avd/config.ini"
emulator="$ANDROID_HOME/emulator/emulator"
"$emulator" -version
"$emulator" -accel-check
"$emulator" -list-avds | tee "$RUNNER_TEMP/avds.txt"
grep -Fx 'swab-review' "$RUNNER_TEMP/avds.txt"
adb start-server
"$emulator" -avd swab-review -port 5554 -no-window -no-audio -no-snapshot \
  -gpu swiftshader -no-boot-anim -no-metrics -feature -Vulkan \
  -cores 2 -memory 2048 -verbose > "$RUNNER_TEMP/emulator.log" 2>&1 &
ep=$!
cleanup() {
  status=$?
  if [ "$status" != 0 ]; then
    tail -120 "$RUNNER_TEMP/emulator.log" || true
    adb devices -l || true
  fi
  adb -s emulator-5554 emu kill || true
  kill "$ep" 2>/dev/null || true
  exit "$status"
}
trap cleanup EXIT
for attempt in $(seq 1 84); do
  kill -0 "$ep" 2>/dev/null || exit 1
  if adb -s emulator-5554 get-state 2>/dev/null | grep '^device$' >/dev/null; then break; fi
  if [ "$attempt" -eq 84 ]; then exit 1; fi
  sleep 5
done
timeout 420 bash -c 'until [ "$(adb -s emulator-5554 shell getprop sys.boot_completed | tr -d "\r")" = 1 ]; do sleep 5; done'
device=(adb -s emulator-5554)
"${device[@]}" shell input keyevent 82
dir="android-review-evidence"
app="dev.jxcks.swabhimaan.review"
"${device[@]}" install "$dir/SWABHIMAAN-review.apk"
"${device[@]}" shell cmd package resolve-activity --brief \
  -a android.intent.action.MAIN -c android.intent.category.LAUNCHER "$app" | tee "$dir/launcher-activity.txt"
grep -F "$app" "$dir/launcher-activity.txt"
# Record the stock Pixel launcher's actual app-drawer entry.
"${device[@]}" shell input keyevent KEYCODE_HOME
"${device[@]}" shell input keyevent KEYCODE_ALL_APPS
for i in $(seq 1 6); do
  "${device[@]}" shell uiautomator dump /sdcard/launcher.xml || true
  "${device[@]}" pull /sdcard/launcher.xml "$dir/launcher.xml" >/dev/null || true
  if grep -Fi 'SWABHIMAAN Review' "$dir/launcher.xml" >/dev/null 2>&1; then break; fi
  dimensions=$("${device[@]}" shell wm size | tail -1 | grep -oE '[0-9]+x[0-9]+' | tail -1)
  width=${dimensions%x*}
  height=${dimensions#*x}
  "${device[@]}" shell input swipe "$((width/2))" "$((height*8/10))" "$((width/2))" "$((height/4))" 500
done
grep -Fi 'SWABHIMAAN Review' "$dir/launcher.xml"
"${device[@]}" exec-out screencap -p > "$dir/launcher.png"

smoke() {
  role=$1
  pattern=$2
  "${device[@]}" shell am force-stop "$app"
  "${device[@]}" shell pm clear "$app"
  "${device[@]}" shell am start -W -a android.intent.action.VIEW -d "swabhimaan-review://review-smoke?role=$role" "$app"
  for i in $(seq 1 18); do
    "${device[@]}" shell uiautomator dump "/sdcard/$role.xml" || true
    "${device[@]}" pull "/sdcard/$role.xml" "$dir/$role.xml" >/dev/null || true
    if test -s "$dir/$role.xml" && grep -Ei "$pattern" "$dir/$role.xml" >/dev/null; then break; fi
    sleep 5
  done
  grep -Ei "$pattern" "$dir/$role.xml" >/dev/null
  grep -F "$app" "$dir/$role.xml" >/dev/null
  "${device[@]}" exec-out screencap -p > "$dir/$role.png"
}
smoke buyer 'market-profile|market-notifications|Browse Market|My Bids'
python3 scripts/android-review/client-smoke.py "$dir" buyer
smoke grower 'Add Produce|Active Inventory|Stock in active bids|Incoming Bids'
grep -F 'android.webkit.WebView' "$dir/grower.xml" >/dev/null
python3 scripts/android-review/client-smoke.py "$dir" grower
