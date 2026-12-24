# Original trading preference artwork
Original static vector illustrations using the existing cream/forest-green/accent palette. Buyer = produce basket; Grower = hand and seedling; Both = exchange between produce basket and seedling. The localized radio labels supply accessible names and the images are decorative, not baked-in text.
Native and web use tiny transparent lossless WebP exports; no new app dependency.
To reproduce from the SVG masters, install CairoSVG 2.8.2 and Pillow 13.0.0 into an isolated environment, then:
```python
import cairosvg, io
from PIL import Image
for role in ("buyer", "grower", "both"):
    data = cairosvg.svg2png(url=f"{role}.svg", output_width=144, output_height=144)
    Image.open(io.BytesIO(data)).convert("RGBA").save(f"{role}.webp", lossless=True, method=6, exact=True)
```
The runtime 42×42 artwork sits within the original fixed 48×48 slot. No change to radio selection, navigation, or role logic.
