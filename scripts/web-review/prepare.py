"""Create a synthetic-only, network-denied review copy. Never run on a Git checkout."""
import os,re
from pathlib import Path
p=Path.cwd()
if os.environ.get('SWABHIMAAN_REVIEW_STAGING')!='1' or (p/'.git').exists():
    raise SystemExit('Run only inside a fresh git archive staging directory.')

def replace(file, before, after):
    path=p/file; old=path.read_text()
    if before not in old: raise ValueError(f'Review transform failed: {file} {before[:80]}')
    path.write_text(old.replace(before,after,1))

def rewrite(file, function):
    path=p/file; old=path.read_text(); data=function(old)
    if old==data: raise ValueError('No review rewrite: '+file)
    path.write_text(data)

replace('mobile/src/auth/service.ts',"__DEV__ && process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1'","process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1'")
replace('mobile/src/auth/service.ts', 'export const publicAccessOnly = false;', 'export const publicAccessOnly = true;')
replace('mobile/src/market/grower-sync.ts', "'http://localhost:3000/'", "'/grower-dashboard/'")
replace('mobile/src/billing/domain.ts', 'export const syntheticBillingReview = false;', 'export const syntheticBillingReview = true;')
# Native-development disclosure is never rendered in this access-only web mode.
# Remove its literal prose from the web bundle as well.
rewrite('mobile/src/auth/copy.ts',lambda old:re.sub(r"(?m)^(\s*preview: )'[^']+'(,)",r"\1''\2",old))
replace('mobile/src/auth/service.ts',r"if (!/^\+91[6-9][0-9]{9}$/.test(phone))","if (phone !== '+919000000005')")
# Keep interactive preview business/identity verification and live MapLibre map enabled in hosted web review.
replace('mobile/src/setup/business-verification.ts',"    if (!__DEV__ && fixture !== 'approved' && fixture !== 'not-confirmed') {\n      return 'unavailable';\n    }\n",'')
replace('mobile/src/setup/identity-verification.ts',"    if (fixture !== 'approved' && fixture !== 'not-confirmed') return 'unavailable';\n",'')
replace('mobile/src/setup/identity-verification.ts'," &&\n  (process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE === 'approved' ||\n    process.env.EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE === 'not-confirmed')",'')
for f in ['mobile/src/setup/business-verification.ts','mobile/src/setup/identity-verification.ts','mobile/src/profile/benefits.ts']:
    rewrite(f,lambda old:re.sub(r"!?__DEV__\s*(&&|\|\|)\s*","",old))
replace('mobile/src/setup/map-access.ts',"process.env.EXPO_PUBLIC_SWABHIMAAN_MAP_DISABLED !== '1'","true")
rewrite('mobile/src/setup/BusinessMap.tsx',lambda old:old.replace("Linking.openURL(url)","Promise.reject(new Error('Unavailable in review'))"))
rewrite('mobile/src/profile/SettingsSheets.tsx',lambda old:old.replace("Linking.openURL(url)","Promise.reject(new Error('Unavailable in review'))"))
rewrite('mobile/app/market/index.tsx',lambda old:re.sub(r'void Linking\.openURL\([^;\n]+\);','void 0; // review external action disabled',old))
# Review fixtures must not expose plausible real phone, GST, email or payment identifiers.
for f in ['grower/src/data/seedData.ts','mobile/src/market/buyer-data.ts']:
    path=p/f; old=path.read_text()
    old=re.sub(r"((?:\bphone|\bemail|\bsellerPhone|\bbuyerPhone|\bcontactPhone|\bgstin|\bupiId)\s*:\s*)['\"][^'\"]*['\"]",r"\1''",old)
    if f.startswith('grower'):
        old=re.sub(r'return `https://wa\.me/[^\n]+;', "return '#';",old)
        old=re.sub(r'return `tel:[^\n]+;', "return '#';",old)
    path.write_text(old)
# Produce photos are selected by the owner and locally re-encoded. Keep their images in this tab session, never in the durable state or a remote upload.
replace('grower/src/domain/producePhotos.ts','export const reviewProducePhotosSessionOnly=false;','export const reviewProducePhotosSessionOnly=true;')
# Account avatars are locally selected and re-encoded; the review never uploads them.
# No real data should traverse from the static site to an API (env vars unset).
print('Synthetic-only web review transforms applied.')
