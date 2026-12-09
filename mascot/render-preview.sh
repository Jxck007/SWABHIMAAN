#!/bin/sh
set -eu
cd "$(dirname "$0")"
RIVE_CLI=${RIVE_CLI:-rive}
mkdir -p .preview-frames
commands=.preview-frames/commands.txt
printf 'viewport 512x512\nfit contain\nadvance 1\n' > "$commands"
i=0
while [ "$i" -lt 90 ]; do
  if [ "$i" -eq 30 ]; then printf 'data Wave=1\n' >> "$commands"; fi
  frame=$(printf '%03d' "$i")
  printf 'screenshot .preview-frames/%s.png\nadvance 2\n' "$frame" >> "$commands"
  i=$((i + 1))
done
printf 'quit\n' >> "$commands"
"$RIVE_CLI" verified --commands="$commands"
ffmpeg -v error -y -framerate 30 -i .preview-frames/%03d.png -c:v libx264 -pix_fmt yuv420p -movflags +faststart preview.mp4
