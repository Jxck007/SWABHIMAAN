// Unified Market Fresh × Harvest Pop palette (WCAG AA/AAA verified).
export const lightColors = {
  surfaceRaised: '#FFFFFF', scrim: 'rgba(20,54,36,0.45)',
  canvas: '#FFF9EA', surface: '#FFFEF7', text: '#143624', secondary: '#4D6250',
  primary: '#164A31', onPrimary: '#FFFFFF', primarySoft: '#EDF5CC',
  action: '#C6E94D', actionPressed: '#ABD03C', onAction: '#143624',
  mango: '#F4B84A', accent: '#F4B84A',
  danger: '#9D2F26', onDanger: '#FFFFFF', dangerSoft: '#F8E9E6', border: '#DCDDC5', controlBorder: '#849A74', focus: '#24558A',
  pendingText: '#684B0B', pendingSurface: '#F8EDD3', membershipBase: '#0D3124', membershipRim: '#8B7545',
  expiredBase: '#333333', expiredRim: '#777777', walletBase: '#0E2930', walletRim: '#5B8C86',
} as const;

export type ThemeColors = { readonly [Key in keyof typeof lightColors]: string };
export const colors = lightColors;

// Near-black neutrals with the light theme's hierarchy: sage stands in for forest, lime stays for the main action.
export const darkColors = {
  ...lightColors,
  canvas: '#0E0F0D', surface: '#181A17', surfaceRaised: '#22251F',
  text: '#F1EDE2', secondary: '#B4B8AB',
  primary: '#BDD3A3', onPrimary: '#16200F', primarySoft: '#272D22',
  border: '#2A2D27', controlBorder: '#747D6B',
  danger: '#F2A093', onDanger: '#2A0F0B', dangerSoft: '#36221F', focus: '#9CC3F5',
  pendingText: '#E9C888', pendingSurface: '#2A2418', scrim: 'rgba(0,0,0,0.6)',
} as const satisfies ThemeColors;

export const space = { xs: 4, sm: 8, md: 12, base: 16, lg: 20, xl: 24, xxl: 32, section: 40 } as const;
export const size = { action: 56, touch: 48, settingsRow: 52, contentMax: 480 } as const;
export const motion = { press: 120, sheetOpen: 260, sheetClose: 240, sheetResize: 275, cardFlip: 360, enter: 220, stagger: 40, savedHold: 500 } as const;
export const radius = { control: 12, panel: 16, pill: 999 } as const;
export const type = {
  display: { fontFamily: 'Manrope700', fontSize: 36, lineHeight: 44, letterSpacing: -0.72 },
  headline: { fontFamily: 'Manrope700', fontSize: 28, lineHeight: 36 },
  body: { fontFamily: 'NotoSans400', fontSize: 16, lineHeight: 24 },
  button: { fontFamily: 'NotoSans600', fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: 'NotoSans400', fontSize: 13, lineHeight: 20 },
} as const;
