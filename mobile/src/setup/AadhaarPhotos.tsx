import { Feather } from '@expo/vector-icons';
import { requireNativeModule } from 'expo';
import { useState } from 'react';
import { Image, Keyboard, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { colors, radius, size, space, type } from '../ui/tokens';
import { aadhaarCopy } from './aadhaar-copy';

const limit = 5 * 1024 * 1024;
type Photo = { uri: string; bytes: number };
type Failure = 'count' | 'large' | 'format' | 'photoError';

// Only selected files are read, directly into memory. No form submission or upload URL.
function webPick(camera: boolean, available: number): Promise<string[] | Failure> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png';
    input.multiple = !camera;
    if (camera) input.setAttribute('capture', 'environment');
    input.oncancel = () => resolve([]);
    input.onchange = async () => {
      const files = Array.from(input.files ?? []);
      if (files.length > available) return resolve('count');
      if (files.some(file => file.size > limit)) return resolve('large');
      if (files.some(file => !['image/jpeg', 'image/png'].includes(file.type))) return resolve('format');
      try {
        resolve(await Promise.all(files.map(file => new Promise<string>((done, fail) => {
          const reader = new FileReader();
          reader.onload = () => done(String(reader.result).split(',')[1]);
          reader.onerror = fail;
          reader.readAsDataURL(file);
        }))));
      } catch { resolve('photoError'); }
    };
    input.click();
  });
}

async function pick(camera: boolean, available: number): Promise<Photo[] | Failure> {
  if (!available) return 'count';
  let data: string[];
  if (Platform.OS === 'web') {
    const selected = await webPick(camera, available);
    if (typeof selected === 'string') return selected;
    data = selected;
  } else {
    const picker = requireNativeModule<{ choose(camera: boolean): Promise<string | null> }>('AadhaarPhoto');
    const result = await picker.choose(camera);
    if (result === 'large' || result === 'format' || result === 'photoError') return result;
    data = result ? [result] : [];
  }
  const photos: Photo[] = [];
  for (const value of data) {
    const bytes = Math.floor(value.replace(/=+$/, '').length * 3 / 4);
    if (bytes > limit) return 'large';
    const mime = value.startsWith('/9j/') ? 'jpeg' : value.startsWith('iVBORw0KGgo') ? 'png' : null;
    if (!mime) return 'format';
    const uri = 'data:image/' + mime + ';base64,' + value;
    const decoded = await new Promise<boolean>(resolve =>
      Image.getSize(uri, () => resolve(true), () => resolve(false)));
    if (!decoded) return 'format';
    photos.push({ uri, bytes });
  }
  return photos;
}

export function AadhaarPhotos({ locale, onCount }: { locale: Locale; onCount: (n: number) => void }) {
  const t = aadhaarCopy[locale];
  const fonts = languageFonts(locale, Platform.OS === 'web');
  const label = [s.label, { fontFamily: fonts.strong }];
  const hint = [s.hint, { fontFamily: fonts.regular }];
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [preview, setPreview] = useState<Photo>();
  const [error, setError] = useState<Failure>();
  const [busy, setBusy] = useState(false);
  const total = photos.reduce((sum, item) => sum + item.bytes, 0);
  const amount = total < 1048576 ? Math.ceil(total / 1024) + ' KB' : (total / 1048576).toFixed(2) + ' MB';

  function update(next: Photo[]) {
    setError(undefined);
    setPhotos(next);
    onCount(next.length);
  }

  async function choose(camera: boolean) {
    if (busy) return;
    Keyboard.dismiss();
    setBusy(true);
    try {
      const result = await pick(camera, 2 - photos.length);
      if (typeof result === 'string') setError(result);
      else if (result.length) update([...photos, ...result]);
    } catch { setError('photoError'); }
    finally { setBusy(false); }
  }

  return <View style={s.section}>
    <Text style={label}>{t.upload}</Text>
    <View style={s.card}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={() => choose(false)}/>
      <View pointerEvents="none" style={s.intro}>
        <Feather name="upload-cloud" size={26} color={colors.primary} aria-hidden/>
        <Text style={hint}>{t.limits}</Text>
      </View>
      {(['camera','gallery'] as const).map(action =>
        <Pressable key={action} testID={'aadhaar-' + action} accessibilityRole="button"
          accessibilityLabel={t[action]} disabled={busy} onPress={() => choose(action === 'camera')}
          style={({ pressed }) => [s.button, pressed && s.pressed]}>
          <Feather name={action === 'camera' ? 'camera' : 'image'} size={19} color={colors.primary} aria-hidden/>
          <Text style={[label, s.center]}>{t[action]}</Text>
        </Pressable>)}
    </View>
    {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={[hint, s.error]}>{t[error]}</Text>}
    {photos.length > 0 && <>
      <View style={s.row}>
        {photos.map((photo, i) => <View key={i} style={s.tile}>
          <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false}/>
          <View style={s.tools}>
            <Pressable accessibilityRole="button" accessibilityLabel={t.zoom + ' ' + (i + 1)}
              style={s.icon} onPress={() => setPreview(photo)}>
              <Feather name="zoom-in" size={21} color={colors.primary}/>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t.remove + ' ' + (i + 1)}
              style={s.icon} disabled={busy} onPress={() => update(photos.filter(item => item !== photo))}>
              <Feather name="trash-2" size={20} color={colors.danger}/>
            </Pressable>
          </View>
        </View>)}
      </View>
      <View style={[s.row, s.total]}>
        <Text style={hint}>{t.total} · {amount}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t.clear} disabled={busy} style={s.clear} onPress={() => update([])}>
          <Text style={[label, s.error]}>{t.clear}</Text>
        </Pressable>
      </View>
    </>}
    {preview && <Modal visible presentationStyle="fullScreen" onRequestClose={() => setPreview(undefined)}>
      <SafeAreaView style={s.preview}>
        <Pressable style={s.icon} accessibilityRole="button" accessibilityLabel={t.close} onPress={() => setPreview(undefined)}>
          <Feather name="x" size={24} color={colors.primary}/>
        </Pressable>
        <Image accessibilityLabel={t.selected} source={{ uri: preview.uri }} style={{ flex: 1 }} resizeMode="contain"/>
      </SafeAreaView>
    </Modal>}
  </View>;
}

const s = StyleSheet.create({
  section: { gap: space.md },
  label: { ...type.button, color: colors.text },
  hint: { ...type.caption, color: colors.secondary, textAlign: 'center' },
  center: { flexShrink: 1, textAlign: 'center' },
  card: { padding: space.base, borderRadius: radius.panel, borderWidth: 1, borderStyle: 'dashed',
    borderColor: colors.controlBorder, backgroundColor: colors.surface, gap: space.sm },
  intro: { alignItems: 'center', gap: space.sm, paddingBottom: space.xs },
  button: { minHeight: size.touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: space.sm, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder, padding: space.sm },
  pressed: { backgroundColor: colors.primarySoft },
  row: { flexDirection: 'row', gap: space.sm },
  total: { flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  clear: { minHeight: size.touch, justifyContent: 'center' },
  error: { textAlign: 'left', color: colors.danger },
  tile: { width: '48%', aspectRatio: 1, overflow: 'hidden', borderRadius: radius.control, justifyContent: 'flex-end' },
  tools: { flexDirection: 'row', justifyContent: 'space-between', padding: space.sm },
  icon: { width: size.touch, height: size.touch, borderRadius: radius.pill, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center' },
  preview: { flex: 1, padding: space.base, backgroundColor: colors.text },
});
