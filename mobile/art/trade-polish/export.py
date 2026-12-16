"""Render the upstream Phosphor Bold SVGs in the Harvest Ledger brand ink."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

from PIL import Image

SOURCE = Path(__file__).resolve().parent
OUTPUT = SOURCE.parent.parent / "assets" / "trade-polish"
INK = "#18543C"

def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temp:
        work = Path(temp)
        for role in ("buyer", "grower", "both"):
            svg = work / f"{role}.svg"
            svg.write_text((SOURCE / f"{role}.svg").read_text().replace("currentColor", INK))
            png = work / f"{role}.png"
            run(["inkscape", str(svg), "--export-width=120", f"--export-filename={png}"], check=True)
            glyph = Image.open(png).convert("RGBA")
            glyph = glyph.crop(glyph.getchannel("A").getbbox())
            glyph.thumbnail((99, 99), Image.Resampling.LANCZOS)
            icon = Image.new("RGBA", (120, 120))
            icon.alpha_composite(glyph, ((120-glyph.width)//2, (120-glyph.height)//2))
            icon.save(OUTPUT / f"{role}.webp", format="WEBP", lossless=True, method=6)

if __name__ == "__main__":
    main()
