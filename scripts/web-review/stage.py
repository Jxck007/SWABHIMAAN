"""Stage exact built web assets with offline-only CSP and source provenance."""
from pathlib import Path
import shutil,re,json,hashlib,os
root=Path.cwd(); mobile=root/'mobile/dist'; grower=root/'grower/dist'; out=root/'review-dist'
assert (mobile/'index.html').is_file() and (grower/'index.html').is_file() and not out.exists()
shutil.copytree(mobile,out)
shutil.copytree(grower,out/'grower-dashboard')
for d in ['assets','src/assets','font-licenses']:
    source=grower/d
    if source.is_dir():
        shutil.copytree(source,out/d,dirs_exist_ok=True)
csp="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tiles.openfreemap.org https://*.openstreetmap.org https://server.arcgisonline.com; font-src 'self' data: https://tiles.openfreemap.org; connect-src 'self' https://tiles.openfreemap.org https://server.arcgisonline.com https://photon.komoot.io https://nominatim.openstreetmap.org; worker-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; media-src 'self' data: blob:"
if os.environ.get('EXPO_PUBLIC_GOOGLE_MAPS_KEY','').strip():
    # Only a build with a Google key may reach Google Maps, Places and Geocoding.
    google='https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com https://*.ggpht.com'
    for directive,extra in (('script-src',google+" 'wasm-unsafe-eval' blob:"),('style-src','https://fonts.googleapis.com'),('img-src',google),('font-src','https://fonts.gstatic.com'),('connect-src',google+' data: blob:'),('frame-src','https://*.google.com')):
        assert csp.count(directive+" 'self'")==1
        csp=csp.replace(directive+" 'self'",directive+" 'self' "+extra)
meta=f'<meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="{csp}"><meta name="description" content="SWABHIMAAN — agricultural trading. Live trades, payments, identity verification and contacts are unavailable.">'
# Keep the established one-time disclosure for direct public Grower visitors.
# Embedded Grower views inherit the access-only entry point and offline gates.
grower_index=out/'grower-dashboard/index.html'
notice=(root/'scripts/web-review/standalone-notice.html').read_text().strip()
html=grower_index.read_text();assert '<div id="root"></div>' in html
grower_index.write_text(html.replace('<div id="root"></div>',notice,1))
for f in out.rglob('*.html'):
    html=f.read_text(); f.write_text(html.replace('<head>','<head>'+meta,1))
    for path in re.findall(r'(?:src|href)="(/[^"]+\.(?:js|css)(?:\?[^"]*)?)"',html):
        assert (out/path.split('?')[0].lstrip('/')).is_file(),(f,path)
for f in out.rglob('*.map'):raise AssertionError(('unexpected source map',f))
for f in out.rglob('*'):
    if f.is_file() and f.stat().st_size>25*1024*1024:raise AssertionError(('oversized file',f))
for f in (out/'grower-dashboard').rglob('*.js'):
    assert all(token not in f.read_text() for token in ('wa.me/','98110 44280','trade@greenvalleyfarms.in','09AABCG4291M1Z5','greenvalleyfarms@okhdfcbank')), f
source=os.environ['SWABHIMAAN_SOURCE_COMMIT']; assert re.fullmatch(r'[0-9a-f]{40}',source)
release={'sourceCommit':source,'reviewTransform':True,'samplePhone':'9000000005','sampleOtp':'024681','contactsEnabled':False,'livePayments':False,'syntheticBillingReview':True,'liveIdentity':False,'liveTrading':False,'mapNetwork':True,'offlineRegionalMap':False,'fileUpload':False,'localAvatarPicker':True,'localProducePhotoPicker':True,'producePhotosSessionOnly':True,'rewardPresentationPreview':False}
(out/'release.json').write_text(json.dumps(release,indent=2)+'\n')
files={str(f.relative_to(out)):hashlib.sha256(f.read_bytes()).hexdigest() for f in out.rglob('*') if f.is_file()}
print(f'Verified {len(files)} files. Review source {source}.')
(root/'review-sha256.json').write_text(json.dumps(files,indent=2)+'\n')
(out/'asset-hashes.json').write_text(json.dumps(files,indent=2)+'\n')
