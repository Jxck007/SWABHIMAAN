// Keep normal map selection available. Android offline review disables map access; hosted web review selects its
// bundled regional picker. Both block outbound network surfaces.
export const mapAccessEnabled = process.env.EXPO_PUBLIC_SWABHIMAAN_MAP_DISABLED !== '1';
