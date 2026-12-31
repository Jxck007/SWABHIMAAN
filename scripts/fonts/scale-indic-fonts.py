"""Make Tamil and Hindi letters look the same size as English at the same font size.

Usage: scale-indic-fonts.py ORIGINALS_DIR
ORIGINALS_DIR holds the four unmodified Noto TTFs (mobile/assets at commit 7d9863e).
Needs: pip install fonttools brotli

Noto draws Hindi letters about 16% taller, and Tamil letters about 40% wider, than Latin
lowercase. Only the script's own letters are scaled. Digits, punctuation and the rupee sign
keep their size so they match Noto Sans, and line metrics stay so no layout moves.
Hinting is dropped because its instructions are written for the original outlines.
"""
import copy, hashlib, json, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem

SCALE = {'NotoSansTamil-Regular': .92, 'NotoSansTamil-Bold': .88,
         'NotoSansDevanagari-Regular': .94, 'NotoSansDevanagari-Bold': .9}
root = Path(__file__).resolve().parents[2]
manifest_path = root / 'grower/fonts/manifest.json'
manifest = json.loads(manifest_path.read_text())
sha = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
shared = lambda code: code < 0x250 or 0x2000 <= code < 0x2300 and code not in (0x200c, 0x200d)

for name, factor in SCALE.items():
    source = Path(sys.argv[1]) / (name + '.ttf')
    original, font = TTFont(source), TTFont(source)
    em = font['head'].unitsPerEm
    for tag in ('DSIG', 'cvt ', 'fpgm', 'prep', 'gasp'):
        if tag in font: del font[tag]
    font['glyf'].removeHinting()
    scale_upem(font, round(em * factor))
    font['head'].unitsPerEm = em
    keep = {glyph for code, glyph in original.getBestCmap().items() if shared(code)}
    pending = list(keep)
    while pending:
        glyph = original['glyf'][pending.pop()]
        for part in glyph.getComponentNames(original['glyf']) if glyph.isComposite() else ():
            if part not in keep: keep.add(part); pending.append(part)
    original['glyf'].removeHinting()
    for glyph in keep:
        font['glyf'][glyph] = copy.deepcopy(original['glyf'][glyph])
        font['hmtx'][glyph] = original['hmtx'][glyph]
    for tag, fields in {'hhea': ('ascent', 'descent', 'lineGap'),
                        'OS/2': ('sTypoAscender', 'sTypoDescender', 'sTypoLineGap', 'usWinAscent', 'usWinDescent'),
                        'post': ('underlinePosition', 'underlineThickness')}.items():
        for field in fields: setattr(font[tag], field, getattr(original[tag], field))
    ttf, woff = root / f'mobile/assets/{name}.ttf', root / f'grower/fonts/{name}.woff2'
    font.save(ttf)
    web = TTFont(ttf); web.flavor = 'woff2'; web.save(woff)
    next(row for row in manifest if row['name'] == name).update(ttfBytes=ttf.stat().st_size,
        woff2Bytes=woff.stat().st_size, sourceSha256=sha(ttf), woff2Sha256=sha(woff))
    print(name, factor, 'kept', len(keep), 'shared glyphs')
manifest_path.write_text(json.dumps(manifest, indent=2) + '\n')
