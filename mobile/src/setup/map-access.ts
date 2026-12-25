// Keep normal map selection available. Offline review copies hard-disable this
// capability before build and independently block outbound network surfaces.
export const mapAccessEnabled = process.env.EXPO_PUBLIC_SWABHIMAAN_MAP_DISABLED !== '1';
