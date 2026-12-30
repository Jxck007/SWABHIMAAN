import { requireNativeModule } from 'expo';
import { Platform } from 'react-native';

type PhotoModule = { choose(camera: boolean, avatar?: boolean): Promise<string | null> };

/** The app's own small picker (modules/aadhaar-photo). It returns base64, or an error name.
 * `avatar` returns a small square JPEG and exists on Android only. */
export function chooseNativePhoto(camera: boolean, avatar = false): Promise<string | null> {
  const native = requireNativeModule<PhotoModule>('AadhaarPhoto');
  return Platform.OS === 'ios' ? native.choose(camera) : native.choose(camera, avatar);
}
