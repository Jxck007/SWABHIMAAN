"""Package rendered, transparent frames into an 8×6 WebP sprite.

Run after render-fallback.mjs; requires Pillow in a local tooling environment.
One 2048×1536 atlas has a bounded 12 MiB uncompressed RGBA footprint.
"""
from pathlib import Path
import os
from PIL import Image

source = Path(os.environ.get('GIFT_FRAME_DIR', '../quality-evidence-v31/gift-frames'))
target = Path('assets/rewards/gift-unboxing-sprite.webp')
files = sorted(source.glob('frame-*.png'))
if len(files) != 48:
    raise ValueError('Expected exactly 48 complete renderer frames')
atlas = Image.new('RGBA', (2048, 1536))
for index, file in enumerate(files):
    with Image.open(file) as img:
        if img.size != (320, 320):
            raise ValueError(f'Unexpected frame dimensions: {file}')
        frame = img.convert('RGBA').resize((256, 256), Image.Resampling.LANCZOS)
        atlas.paste(frame, ((index % 8) * 256, (index // 8) * 256))
atlas.save(target, quality=81, method=4)
print(f'{target} — {target.stat().st_size:,} bytes, {atlas.size}')
