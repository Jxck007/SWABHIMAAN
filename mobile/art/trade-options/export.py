"""Render role illustrations from approved SWABHIMAAN pose captures plus vector props.
Inputs are official review rig frames 183 (wave), 502 (present), 434 (hop).
Requires Inkscape and Pillow with WebP. The original mascot and animation aren't modified.
"""
from collections import deque
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

from PIL import Image

source = Path(__file__).resolve().parent
mobile = source.parent.parent
output = mobile / 'assets' / 'trade-options'
output.mkdir(exist_ok=True)

def silhouette(image):
    """Keep the largest connected alpha silhouette, dropping loose success particles."""
    mask = image.getchannel('A')
    w, h = image.size
    alpha = mask.load()
    seen = set()
    largest = set()
    for y in range(h):
        for x in range(w):
            start = (x, y)
            if alpha[start] == 0 or start in seen:
                continue
            region = {start}
            seen.add(start)
            queue = deque([start])
            while queue:
                px, py = queue.popleft()
                for qx, qy in [(px-1,py),(px+1,py),(px,py-1),(px,py+1)]:
                    item = (qx, qy)
                    if 0 <= qx < w and 0 <= qy < h and item not in seen and alpha[item]:
                        seen.add(item); region.add(item); queue.append(item)
            if len(region) > len(largest):
                largest = region
    clean = Image.new('L', image.size, 0)
    clean_pixels = clean.load()
    for item in largest:
        clean_pixels[item] = alpha[item]
    image.putalpha(clean)
    return image

with TemporaryDirectory() as scratch:
    raster = Path(scratch) / 'prop.png'
    for name in ('buyer', 'grower', 'both'):
        run(['inkscape', str(source / f'{name}.svg'), '--export-type=png', f'--export-filename={raster}'], check=True)
        prop = Image.open(raster).convert('RGBA')
        character = silhouette(Image.open(source / 'poses' / f'{name}.png').convert('RGBA'))
        if name == 'both':
            raised = Image.new('RGBA', prop.size)
            raised.paste(prop, (0, -38))
            prop = raised
        scene = Image.alpha_composite(prop, character)
        cropped = scene.crop(scene.getchannel('A').getbbox())
        cropped.thumbnail((144, 144), Image.Resampling.LANCZOS)
        cropped.save(output / f'{name}.webp', format='WEBP', quality=87, method=6)
        raster.unlink()
