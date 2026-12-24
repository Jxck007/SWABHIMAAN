#!/usr/bin/env bash
set -euo pipefail
dir=$1
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
test -n "$sdk"
aapt="$(find "$sdk/build-tools" -type f -name aapt | sort -V | tail -1)"
apksigner="$(find "$sdk/build-tools" -type f -name apksigner | sort -V | tail -1)"
test -x "$aapt" && test -x "$apksigner"
"$aapt" dump badging "$dir/SWABHIMAAN-review.apk" > "$dir/manifest.txt"
"$aapt" dump permissions "$dir/SWABHIMAAN-review.apk" > "$dir/permissions.txt"
"$apksigner" verify --verbose --print-certs "$dir/SWABHIMAAN-review.apk" > "$dir/signature.txt"
PYTHONPATH=scripts/android-review python3 - "$dir" <<'PY'
from pathlib import Path
import sys, json
from evidence import verify_apk
print(json.dumps(verify_apk(Path(sys.argv[1])), indent=2))
PY
