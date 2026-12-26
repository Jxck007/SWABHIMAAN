import re,json,base64,mimetypes
from pathlib import Path
d=Path('grower/dist')
html=(d/'index.html').read_text()
# No external fonts/preconnect/network in the native demo.
html=re.sub(r'<link[^>]+(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>','',html)
def asset(path):
 p=d/path.lstrip('/')
 # Keep six owner-provided seed images readable in the native bridge/session
 # threshold without enormous 1024px data URLs. Other asset types stay exact.
 if p.parent == d/'src/assets/images' and p.suffix=='.jpg':
  thumbnail=p.parent/'native-review'/p.name
  if not thumbnail.is_file() or thumbnail.stat().st_size>256*1024:
   raise RuntimeError(f'Missing or oversized native produce thumbnail {path}')
  p=thumbnail
 if not p.is_file(): raise RuntimeError(f'Missing build asset {path}')
 return 'data:'+ (mimetypes.guess_type(p)[0] or 'application/octet-stream')+';base64,'+base64.b64encode(p.read_bytes()).decode()
def assets(text):
 return re.sub(r'/(?:src/assets|assets)/[a-zA-Z0-9_.%/-]+\.(?:png|jpe?g|webp|svg|gif|woff2?|ttf)',lambda m:asset(m.group()),text)
def script(m):
 p=d/m.group(1).lstrip('/')
 src=p.read_text()
 if re.search(r'\bimport\s*\(',src): raise RuntimeError('Grower runtime has dynamic imports; offline bundle requires explicit chunk resolution')
 return '<script type="module">'+assets(src).replace('</script','<\\/script')+'</script>'
html,n=re.subn(r'<script[^>]*src="([^"]+\.js)"[^>]*></script>',script,html)
if n!=1:raise RuntimeError('Expected exactly one JS entry')
def css(m):
 return '<style>'+assets((d/m.group(1).lstrip('/')).read_text()).replace('</style','<\\/style')+'</style>'
html,n=re.subn(r'<link[^>]*rel="stylesheet"[^>]*href="([^"]+\.css)"[^>]*>',css,html)
if n!=1:raise RuntimeError('Expected exactly one CSS entry')
html=html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; connect-src \'none\'; frame-src \'none\'; base-uri \'none\'; form-action \'none\'">')
html=html.replace('<body>','<body><script>document.addEventListener("click",function(e){var a=e.target.closest("a");if(a){e.preventDefault();e.stopImmediatePropagation();}},true);window.open=function(){return null};</script>')
out=Path('mobile/src/review/grower-html.ts');out.parent.mkdir(exist_ok=True)
out.write_text('export const reviewGrowerHtml = '+json.dumps(html)+';\n')
print('Offline native grower HTML bytes:',len(html.encode()))
