"""Generate text-free foil surfaces for the native and web benefit card."""
from math import cos, exp, sin, hypot, atan2
from pathlib import Path
from random import Random
from PIL import Image
W,H=760,430
OUT=Path(__file__).resolve().parents[1]/'assets'/'profile'
palettes={
 'subscription':((11,34,26),(26,63,46),(238,202,122),(115,177,131)),
 'subscription-muted':((27,27,27),(59,59,59),(213,213,213),(153,153,153)),
 'wallet':((11,28,34),(24,58,63),(169,225,218),(108,171,168)),
}
for name,(dark,base,foil,cool) in palettes.items():
 rng=Random(3281)
 img=Image.new('RGB',(W,H)); px=img.load()
 for y in range(H):
  for x in range(W):
   u,v=x/(W-1),y/(H-1)
   sweep=u+.38*v
   tint=.15+.55*u+.19*(1-v)+.10*cos(v*4+u*2)
   col=[a+(b-a)*tint for a,b in zip(dark,base)]
   right=max(0,min(1,(u-.40)/.55))
   r=hypot((u-.99)*1.28,(v-.18)*.93)
   theta=atan2((v-.18)*.93,(u-.99)*1.28)
   line=max(0,sin(112*r+1.8*sin(theta*3)))**14
   glare=(.29*exp(-((sweep-1.06)/.10)**2)+.14*exp(-((sweep-.91)/.032)**2))*right
   edge=.13*exp(-((sweep-1.22)/.016)**2)*right
   rings=.13*line*right*exp(-((r-.32)/.40)**2)
   t=min(.42,glare+edge+rings)
   tone=[foil[c]*(.65+.34*cos(r*8)**2)+cool[c]*(.35-.34*cos(r*8)**2) for c in range(3)]
   grain=rng.uniform(-1.2,1.2)+.40*sin(y*2.6+x*.11)
   px[x,y]=tuple(round(max(0,min(255,c*(1-t)+b*t+grain))) for c,b in zip(col,tone))
 img.save(OUT/f'{name}-foil.jpg',quality=88,subsampling=0,optimize=True)
