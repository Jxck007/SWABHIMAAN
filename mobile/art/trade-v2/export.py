"""Compose static role art from exact approved mascot stills (no new mascot animation).

SVG props use the same viewbox as the original role poses. The masked grip
from the existing mascot is put back over the clipboard so it reads as held.
Run: python3 mobile/art/trade-v2/export.py (requires Inkscape and Pillow).
"""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

from PIL import Image, ImageChops, ImageDraw, ImageFilter

SOURCE = Path(__file__).resolve().parent
MOBILE = SOURCE.parent.parent
POSES = SOURCE.parent / 'trade-options' / 'poses'
OUTPUT = MOBILE / 'assets' / 'trade-v2'

def clipboard_grip(character):
    # Restore the right palm and wrist; keep the apple body behind the board.
    mask = Image.new('L', character.size)
    ImageDraw.Draw(mask).polygon(
        [(371, 274), (386, 273), (401, 282), (410, 299), (413, 317),
         (401, 334), (383, 346), (380, 356), (360, 359), (343, 350),
         (336, 340), (342, 326), (353, 321), (372, 312), (380, 303),
         (366, 297), (361, 286)], fill=255,
    )
    mask = mask.filter(ImageFilter.GaussianBlur(1.35))
    hand = character.copy()
    hand.putalpha(ImageChops.multiply(character.getchannel('A'), mask))
    return hand

def compose(character, hoe=None, order=None):
    scene = Image.new('RGBA', character.size)
    if hoe:
        scene.alpha_composite(hoe)
    scene.alpha_composite(character)
    if order:
        scene.alpha_composite(order)
        scene.alpha_composite(clipboard_grip(character))
    # Use the same framing and scale for all three roles.
    scene = scene.crop((6, 43, 494, 471))
    scene.thumbnail((384, 384), Image.Resampling.LANCZOS)
    return scene

def main():
    OUTPUT.mkdir(exist_ok=True)
    with TemporaryDirectory() as tmp:
        layers = {}
        for name in ('hoe', 'order'):
            target = Path(tmp) / f'{name}.png'
            run(['inkscape', str(SOURCE / f'{name}.svg'), f'--export-filename={target}'], check=True)
            layers[name] = Image.open(target).convert('RGBA')
        for role, pose, tools in [
            ('buyer', 'buyer', ('order',)),
            ('grower', 'grower', ('hoe',)),
            ('both', 'buyer', ('hoe', 'order')),
        ]:
            character = Image.open(POSES / f'{pose}.png').convert('RGBA')
            image = compose(character, **{name: layers[name] for name in tools})
            image.save(OUTPUT / f'{role}.webp', format='WEBP', quality=90, method=6)

if __name__ == '__main__':
    main()
