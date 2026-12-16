# Chennai map preview

Map data © OpenStreetMap contributors, licensed under the Open Database License
(ODbL) 1.0: https://www.openstreetmap.org/copyright

Source extract (Dec 10, 2026):
https://api.openstreetmap.org/api/0.6/map?bbox=80.227,12.964,80.257,12.991

The condensed geodata used to render the map is included in
`chennai-map-source.json.gz`, also under the ODbL. This bundle does not contain
OpenStreetMap server tiles. The app does not make map requests or use device GPS.
Regenerate the map image from that data with `python tools/render-business-map.py`
(Pillow and DejaVu Sans). Pass an OSM XML extract as the optional first argument
to regenerate the geodata.
