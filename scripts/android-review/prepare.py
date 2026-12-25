import re, json, base64, mimetypes
from pathlib import Path
root=Path.cwd()
def edit(name, old, new):
 p=root/name; data=p.read_text()
 if old not in data: raise RuntimeError(f"Review transform mismatch: {name}: {old[:90]}")
 p.write_text(data.replace(old,new,1))
p=root/'mobile/app.json'
d=json.loads(p.read_text()); expo=d['expo']; expo.update(name='SWABHIMAAN Review',slug='swabhimaan-review',scheme='swabhimaan-review',icon='./assets/mascot-fallback.png')
expo['android'].update(package='dev.jxcks.swabhimaan.review',adaptiveIcon={'foregroundImage':'./assets/mascot-fallback.png','backgroundColor':'#F8FAF5'},blockedPermissions=['android.permission.INTERNET','android.permission.ACCESS_FINE_LOCATION','android.permission.ACCESS_COARSE_LOCATION','android.permission.ACCESS_BACKGROUND_LOCATION','android.permission.CAMERA','android.permission.RECORD_AUDIO','android.permission.READ_CONTACTS','android.permission.CALL_PHONE','android.permission.SEND_SMS','android.permission.READ_SMS','android.permission.READ_EXTERNAL_STORAGE','android.permission.WRITE_EXTERNAL_STORAGE','android.permission.SYSTEM_ALERT_WINDOW','android.permission.READ_MEDIA_IMAGES','android.permission.READ_MEDIA_VIDEO','android.permission.READ_MEDIA_AUDIO','android.permission.MANAGE_EXTERNAL_STORAGE','android.permission.QUERY_ALL_PACKAGES','android.permission.POST_NOTIFICATIONS'])
for plugin in expo.get('plugins',[]):
 if isinstance(plugin,list) and plugin[0]=='expo-splash-screen':
  plugin[1].update(image='./assets/mascot-fallback.png',imageWidth=180)
p.write_text(json.dumps(d,indent=2)+'\n')
edit('mobile/src/auth/service.ts',"__DEV__ && process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1'","process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1'")
edit('mobile/src/auth/service.ts',r"if (!/^\+91[6-9][0-9]{9}$/.test(phone))","if (phone !== '+919000000005')")
# Only this isolated review-package build admits synthetic verification.
for name in ['mobile/src/setup/business-verification.ts','mobile/src/setup/identity-verification.ts','mobile/src/profile/benefits.ts']:
 p=root/name; data=p.read_text(); data=data.replace("__DEV__ && ", "").replace("!__DEV__ || ", "").replace("!__DEV__ ||\n      ", ""); p.write_text(data)
# Disable all outbound hand-offs from the buyer panel in this demo.
p=root/'mobile/app/market/index.tsx'; data=p.read_text(); data,n=re.subn(r'void Linking\.openURL\([^;\n]+\);','void 0; // offline review: external navigation disabled',data)
if n<1: raise RuntimeError('Expected contact/navigation callsites')
p.write_text(data)
# Map/geolocation are intentionally unavailable in this isolated native package.
edit('mobile/src/setup/map-access.ts',"process.env.EXPO_PUBLIC_SWABHIMAAN_MAP_DISABLED !== '1'","false")
# The only other external intents are static policies/map attribution. Prevent app switching in review.
for name in ['mobile/src/profile/SettingsSheets.tsx','mobile/src/setup/BusinessMap.tsx']:
 p=root/name; data=p.read_text(); data,n=re.subn(r'Linking\.openURL\(url\)', 'Promise.resolve()',data)
 if n<1: raise RuntimeError(f'Expected external navigation call in {name}')
 p.write_text(data)
# Keep every fixture contact fictitious/empty and make external links in the grower view inert.
for name in ['grower/src/data/seedData.ts','mobile/src/market/buyer-data.ts']:
 p=root/name; data=p.read_text(); data=re.sub(r"((?:\bphone|\bemail|\bsellerPhone|\bbuyerPhone|\bcontactPhone)\s*:\s*)['\"][^'\"]*['\"]",r"\1''",data); p.write_text(data)
# Native review WebView has no remote network surface. Browser preview path remains untouched.
# The synthetic document has its own exact trusted origin, not the production host.
edit('mobile/app/grower/index.tsx','const nativeGrowerOrigin = GROWER_ORIGIN;',"const nativeGrowerOrigin = 'https://swabhimaan-review.invalid';")
edit('mobile/app/grower/index.tsx',"import { WebView } from 'react-native-webview';","import { WebView } from 'react-native-webview';\nimport { reviewGrowerHtml } from '../../src/review/grower-html';")
edit('mobile/app/grower/index.tsx','source={{ uri: GROWER_URL }}',"""source={{ html: reviewGrowerHtml, baseUrl: 'https://swabhimaan-review.invalid/' }}
              originWhitelist={['https://swabhimaan-review.invalid/*', 'about:blank']}
              onShouldStartLoadWithRequest={({url}) => url === 'about:blank' || url === 'https://swabhimaan-review.invalid/'}
              allowFileAccess={false}
              allowFileAccessFromFileURLs={false}
              allowUniversalAccessFromFileURLs={false}
              setSupportMultipleWindows={false}""")
# Clearly label fixture-only review; normal Welcome/auth screens remain navigable.
p=root/'mobile/app/review-smoke.tsx'
p.write_text("""import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { authService, previewAuth } from '../src/auth/service';
import { useAuthDraft } from '../src/auth/state';
import { useOnboardingPreferences } from '../src/onboarding/preferences';

export default function ReviewSmoke() {
 const { role } = useLocalSearchParams<{role?:string}>();
 const auth=useAuthDraft();
 const prefs=useOnboardingPreferences();
 const router=useRouter();
 useEffect(() => {
  if (!previewAuth) return;
  let alive=true;
  async function start() {
   const phone='+919000000005';
   const result=await authService.requestCode(phone);
   if (!result.ok || !alive) return;
   const verified=await authService.verifyCode(result.data.id,'024681',new AbortController().signal,'signin');
   if (!verified.ok || !alive) return;
   prefs.setLocale('en'); prefs.setRole(role==='grower'?'grower':'buyer');
   auth.setNext(verified.data.next); auth.openMarket();
   router.replace(role==='grower'?'/grower':'/market');
  }
  void start(); return () => {alive=false};
 }, []);
 return <View><Text>SWABHIMAAN Review - synthetic login only</Text></View>;
}
""")
# The review package label remains distinct. The source auth screen must retain a
# truthful access-only disclosure rather than a persistent banner on every view.
access=(root/'mobile/app/auth/mobile.tsx').read_text()
welcome=(root/'mobile/src/screens/WelcomeScreen.tsx').read_text()
if '!publicAccessOnly && previewAuth && <Text testID="sample-access-note"' not in access or 'testID="sample-welcome-note"' in welcome:
 raise RuntimeError('Review access-only disclosure is required')
