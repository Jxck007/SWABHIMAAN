"""Render the bundled, attributed Chennai demo map from OpenStreetMap data."""
import gzip
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

bounds = (80.227, 12.964, 80.257, 12.991)
folder = Path(__file__).resolve().parents[1] / "assets/setup"
datafile = folder / "chennai-map-source.json.gz"
if len(sys.argv) == 2:
    root = ET.parse(sys.argv[1]).getroot()
    nodes, labels = {}, []
    for node in root.findall('node'):
        p = (float(node.get('lon')), float(node.get('lat')))
        nodes[node.get('id')] = p
        tags = {x.get('k'): x.get('v') for x in node.findall('tag')}
        if tags.get('place') in ('suburb', 'neighbourhood') and tags.get('name') in ('Taramani', 'Perungudi', 'Baby Nagar', 'Kandan­swamy Nagar', 'Nehru Nagar Industrial Estate', 'Avvai Nagar', 'Jayendra Colony'):
            labels.append((tags['name'], p))
    lines = []
    for way in root.findall('way'):
        tags = {x.get('k'): x.get('v') for x in way.findall('tag')}
        kind = None
        if tags.get('leisure') in ('park', 'garden', 'nature_reserve') or tags.get('landuse') in ('forest', 'grass', 'recreation_ground'): kind = 'park'
        if tags.get('natural') == 'water' or tags.get('landuse') == 'reservoir':kind = 'water'
        if tags.get('waterway') in ('river', 'canal', 'stream'):kind = 'stream'
        if tags.get('railway') in ('rail', 'light_rail', 'subway'):kind = 'rail'
        road = tags.get('highway','').removesuffix('_link')
        if road in ('motorway','trunk','primary','secondary'):kind = 'arterial'
        if road in ('tertiary',):kind = 'collector'
        if road in ('residential','unclassified','living_street','service'):kind = 'local'
        if not kind: continue
        coords = [nodes[x.get('ref')] for x in way.findall('nd') if x.get('ref') in nodes]
        if len(coords) >= 2:
            lines.append((kind, coords))
    data = {'bounds': bounds, 'features': lines, 'labels': labels}
    datafile.write_bytes(gzip.compress(json.dumps(data, separators=(',',':')).encode(), mtime=0))
else:
    data=json.loads(gzip.decompress(datafile.read_bytes()))
    bounds=data['bounds']

w,h=1440,1320
im=Image.new('RGB',(w,h),'#edf0e7'); draw=ImageDraw.Draw(im)
def xy(p):
    return (round((p[0]-bounds[0])/(bounds[2]-bounds[0])*w),round((bounds[3]-p[1])/(bounds[3]-bounds[1])*h))
listings = [(kind,[xy(p) for p in coords]) for kind,coords in data['features']]
for kind,col in [('park','#dce9ce'),('water','#bedbdf')]:
    for k,pts in listings:
        if k==kind and len(pts)>=4 and pts[0]==pts[-1]:draw.polygon(pts,fill=col)
for kind,stro,ink,outer,inner in [
    ('stream',None,'#adcfd5',0,5),('rail',None,'#bec6bc',0,4),
    ('local','#dce0d5','#fffef9',10,7),('collector','#d3d9cd','#fffdfa',21,16),
    ('arterial','#dacaa5','#fbefd0',31,23)]:
    for color,size in ((stro,outer),(ink,inner)):
        if color:
            for k,pts in listings:
                if k==kind:draw.line(pts,fill=color,width=size,joint='curve')
primary=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',40)
minor=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',31)
for name,p in data['labels']:
    font=primary if name in ('Taramani','Perungudi') else minor
    draw.text(xy(p),name,fill='#48584e',font=font,anchor='mm',stroke_width=3,stroke_fill='#fffefa')
im.save(folder / 'chennai-map.webp', 'WEBP', quality=88, method=6)
