"""Cut the approved card plates to their real outline.

The kit's plates are opaque pictures on a cream sheet, so their corners would show
as a pale rectangle on any other colour. This upscales each plate twice and gives it
an exact transparent outline, plus a muted copy for paused, expired and used states.

Run from mobile/: python3 tools/cards/build-plates.py   (needs Pillow)
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
SOURCE, OUT = Path(__file__).parent / 'source', ROOT / 'assets/cards'
SCALE, SMOOTH = 2, 4

# The ticket's edge, clockwise, in the plate's own 536 x 294 pixels.
TICKET = [
    [(28, 1.8), (387, 1.8)], [(390, 4), (392.5, 9), (396, 13.5), (400, 15.2), (402.8, 14)], [(403.5, 9.5), (407, 4), (412, 2)],
    [(510, 2)], [(515.5, 5), (519, 11), (524, 17), (531, 20), (535.5, 25)], [(536, 120)],
    [(530, 123), (523, 130), (519, 139), (518.8, 148), (521, 157), (527, 165.5), (536, 170)], [(536, 263)],
    [(531.5, 267.5), (522.5, 270.5), (518, 276.5), (516, 283), (512, 288), (508, 289.6)], [(412, 289.6)],
    [(407, 287), (404, 281.5)], [(399, 281), (395, 283), (392, 289), (387, 291.8)], [(28, 291.8)],
    [(23, 287), (19.5, 278), (11.5, 271.8), (4, 270), (1.4, 264)], [(1.4, 177)],
    [(6, 174), (14.5, 168), (21.5, 158), (24, 147), (23, 138.5), (18, 129), (9.5, 122.8), (1.4, 120.5)], [(1.4, 28)],
    [(4.5, 24), (14.5, 19), (20.5, 12), (23, 5), (28, 1.8)],
]


def ticket_mask(size):
    k = SCALE * SMOOTH
    mask = Image.new('L', (size[0] * k, size[1] * k))
    ImageDraw.Draw(mask).polygon([(x * k, y * k) for part in TICKET for x, y in part], fill=255)
    return mask.resize((size[0] * SCALE, size[1] * SCALE), Image.LANCZOS)


def card_mask(size, box, radius):
    k = SCALE * SMOOTH
    mask = Image.new('L', (size[0] * k, size[1] * k))
    ImageDraw.Draw(mask).rounded_rectangle([v * k for v in box], radius * k, fill=255)
    return mask.resize((size[0] * SCALE, size[1] * SCALE), Image.LANCZOS)


def build(name, mask_of, muted=None):
    plate = Image.open(SOURCE / f'{name}-art.webp').convert('RGB')
    mask = mask_of(plate.size)
    large = plate.resize((plate.width * SCALE, plate.height * SCALE), Image.LANCZOS)
    copies = {name: large}
    if muted:
        copies[f'{name}-muted'] = ImageEnhance.Brightness(ImageEnhance.Color(large).enhance(muted[0])).enhance(muted[1])
    for key, image in copies.items():
        image = image.convert('RGBA')
        image.putalpha(mask)
        image.crop(mask.point(lambda a: 255 if a > 8 else 0).getbbox()).save(OUT / f'{key}.webp', quality=88, method=6)
        print(key, Image.open(OUT / f'{key}.webp').size)


OUT.mkdir(parents=True, exist_ok=True)
build('membership', lambda s: card_mask(s, (0.6, 0.6, s[0] - 0.8, s[1] - 0.8), 20), muted=(0.12, 1.12))
build('wallet', lambda s: card_mask(s, (0.6, 0.6, s[0] - 0.8, s[1] - 0.8), 20))
build('voucher', ticket_mask, muted=(0.15, 0.97))
