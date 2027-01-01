import { type ThemeColors, radius, size, space, type } from '../ui/tokens';
import { ThemedText as Text, useTheme, useThemedStyles } from '../ui/theme';
import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Keyboard, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { languageFonts, type Locale } from '../onboarding/copy';
import { aadhaarCopy } from './aadhaar-copy';
import { chooseNativePhoto } from './native-photo';

const limit = 5 * 1024 * 1024;
type Photo = { uri: string; bytes: number };
type Failure = 'count' | 'large' | 'format' | 'photoError';

const cameraEdge = 2048;
// A desktop browser ignores `capture` and would only show the same file window twice.
const canCamera = Platform.OS !== 'web' || (typeof navigator !== 'undefined' &&
  (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)));

/** Phone cameras often save more than 5 MB, so a fresh photo is made smaller instead of refused. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, cameraEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!context) return 'photoError';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
}

function webPick(camera: boolean): Promise<string | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = camera ? 'image/*' : 'image/jpeg,image/png';
    if (camera) input.setAttribute('capture', 'environment');
    input.multiple = false;
    input.oncancel = () => resolve(null);
    input.onchange = () => {
      if (input.files && input.files.length > 1) return resolve('count');
      const file = input.files?.[0];
      if (!file) return resolve(null);
      if (camera) return void shrink(file).then(resolve, () => resolve('photoError'));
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
  const value = await (Platform.OS === 'web' ? webPick(camera) : chooseNativePhoto(camera));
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
  const { colors } = useTheme();
  const s = useThemedStyles(createS);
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

  const choice = (id: string, name: string, camera: boolean) => <Pressable testID={id} accessibilityRole="button" accessibilityLabel={name}
    accessibilityLanguage={locale} accessibilityHint={t.limits} disabled={busy} onPress={() => choose(camera)}
    style={({ pressed }) => [s.button, camera && s.camera, pressed && s.pressed]}>
    <Text style={[label, s.center]}>{name}</Text>
  </Pressable>;

  return <View style={s.section}>
    <Text style={label}>{t.upload}</Text>
    <View style={s.card}>
      <Feather name="camera" size={28} color={colors.primary} aria-hidden/>
      <Text style={hint}>{t.limits}</Text>
      <View style={s.choices}>
        {canCamera && choice('aadhaar-camera', t.camera, true)}
        {choice('aadhaar-browse', canCamera ? t.gallery : t.browse, false)}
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
          <Pressable testID="aadhaar-remove-photo" accessibilityRole="button" accessibilityLabel={t.remove}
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

const createS = (colors: ThemeColors) => StyleSheet.create({
  section: { gap: space.md },
  label: { ...type.button, color: colors.text },
  hint: { ...type.caption, color: colors.secondary, textAlign: 'center' },
  center: { textAlign: 'center' },
  card: { alignItems: 'center', padding: space.base, borderRadius: radius.panel, borderWidth: 1, borderStyle: 'dashed',
    borderColor: colors.controlBorder, backgroundColor: colors.surface, gap: space.md },
  choices: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  camera: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  button: { flexGrow: 1, flexBasis: 128, minHeight: size.touch, justifyContent: 'center', paddingHorizontal: space.md,
    paddingVertical: space.sm, borderRadius: radius.control, borderWidth: 1, borderColor: colors.controlBorder },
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
