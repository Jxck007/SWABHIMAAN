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

function webPick(camera: boolean): Promise<string | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png';
    input.multiple = false;
    if (camera) input.setAttribute('capture', 'environment');
    input.oncancel = () => resolve(null);
    input.onchange = () => {
      if (input.files && input.files.length > 1) return resolve('count');
      const file = input.files?.[0];
      if (!file) return resolve(null);
      if (file.size > limit) return resolve('large');
      if (!['image/jpeg', 'image/png'].includes(file.type)) return resolve('format');
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => resolve('photoError');
      reader.readAsDataURL(file);
    };
    input.click();
  });
}

async function pick(camera: boolean): Promise<Photo | Failure | null> {
  const value = Platform.OS === 'web' ? await webPick(camera)
    : await requireNativeModule<{ choose(camera: boolean): Promise<string | null> }>('AadhaarPhoto').choose(camera);
  if (value === null || value === 'large' || value === 'format' || value === 'photoError' || value === 'count') return value;
  const bytes = Math.floor(value.replace(/=+$/, '').length * 3 / 4);
  if (bytes > limit) return 'large';
  const mime = value.startsWith('/9j/') ? 'jpeg' : value.startsWith('iVBORw0KGgo') ? 'png' : null;
  if (!mime) return 'format';
  const uri = 'data:image/' + mime + ';base64,' + value;
  const decoded = await new Promise<boolean>(resolve =>
    Image.getSize(uri, () => resolve(true), () => resolve(false)));
  if (!decoded) return 'format';
  return { uri, bytes };
}

export function AadhaarPhotos({ locale, onSelected }: { locale: Locale; onSelected: (selected: boolean) => void }) {
  const t = aadhaarCopy[locale];
  const fonts = languageFonts(locale, Platform.OS === 'web');
  const label = [s.label, { fontFamily: fonts.strong }];
  const hint = [s.hint, { fontFamily: fonts.regular }];
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [preview, setPreview] = useState<Photo>();
  const [error, setError] = useState<Failure>();
  const [busy, setBusy] = useState(false);
  const total = photo?.bytes ?? 0;
  const amount = total < 1048576 ? Math.ceil(total / 1024) + ' KB' : (total / 1048576).toFixed(2) + ' MB';

  function update(next: Photo | null) {
    setError(undefined);
    setPhoto(next);
    onSelected(!!next);
  }

  async function choose(camera: boolean) {
    if (busy) return;
    if (photo) return setError('count');
    Keyboard.dismiss();
    setBusy(true);
    try {
      const result = await pick(camera);
      if (typeof result === 'string') setError(result);
      else if (result) update(result);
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
      <View style={s.row}>
        {(['camera','gallery'] as const).map(action =>
          <Pressable key={action} testID={'aadhaar-' + action} accessibilityRole="button"
            accessibilityLabel={t[action]} disabled={busy} onPress={() => choose(action === 'camera')}
            style={({ pressed }) => [s.button, pressed && s.pressed]}>
            <Feather name={action === 'camera' ? 'camera' : 'image'} size={19} color={colors.primary} aria-hidden/>
            <Text style={[label, s.center]}>{t[action]}</Text>
          </Pressable>)}
      </View>
    </View>
    {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={[hint, s.error]}>{t[error]}</Text>}
    {photo && <>
      <View style={s.tile}>
        <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessible={false}/>
        <View style={s.tools}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.zoom}
            style={s.icon} onPress={() => setPreview(photo)}>
            <Feather name="zoom-in" size={21} color={colors.primary}/>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t.remove}
            style={s.icon} disabled={busy} onPress={() => update(null)}>
            <Feather name="trash-2" size={20} color={colors.danger}/>
          </Pressable>
        </View>
      </View>
      <View style={[s.row, s.total]}>
        <Text style={hint}>{t.total} · {amount}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t.clear} disabled={busy} style={s.clear} onPress={() => update(null)}>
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
  center: { width: '100%', textAlign: 'center' },
  card: { padding: space.md, borderRadius: radius.panel, borderWidth: 1, borderStyle: 'dashed',
    borderColor: colors.controlBorder, backgroundColor: colors.surface, gap: space.sm },
  intro: { alignItems: 'center', gap: space.sm, paddingBottom: space.xs },
  button: { flex: 1, minWidth: 0, minHeight: 84, alignItems: 'center', justifyContent: 'center',
    gap: space.sm, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder, paddingVertical: space.sm, paddingHorizontal: space.xs },
  pressed: { backgroundColor: colors.primarySoft },
  row: { flexDirection: 'row', gap: space.sm },
  total: { flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  clear: { minHeight: size.touch, justifyContent: 'center' },
  error: { textAlign: 'left', color: colors.danger },
  tile: { alignSelf: 'center', width: '55%', aspectRatio: 1, overflow: 'hidden', borderRadius: radius.control, justifyContent: 'flex-end' },
  tools: { flexDirection: 'row', justifyContent: 'space-between', padding: space.sm },
  icon: { width: size.touch, height: size.touch, borderRadius: radius.pill, backgroundColor: colors.surface,
    alignItems: 'center', justifyContent: 'center' },
  preview: { flex: 1, padding: space.base, backgroundColor: colors.text },
});
