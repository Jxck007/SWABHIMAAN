export const colors = {
  canvas: '#F8F8F3', surface: '#FFFFFF', text: '#17251E', secondary: '#526158',
  primary: '#18543C', onPrimary: '#FFFFFF', primarySoft: '#E5F0E8',
  danger: '#9D2F26', dangerSoft: '#F8E9E6', accent: '#EBC36B', border: '#DCE3DB', controlBorder: '#77867B', focus: '#24558A',
} as const;

export const space = { xs: 4, sm: 8, md: 12, base: 16, lg: 20, xl: 24, xxl: 32, section: 40 } as const;
export const size = { action: 56 } as const;
export const radius = { control: 12, panel: 16, pill: 999 } as const;
export const type = {
  display: { fontFamily: 'Manrope700', fontSize: 36, lineHeight: 44, letterSpacing: -0.72 },
  headline: { fontFamily: 'Manrope700', fontSize: 28, lineHeight: 36 },
  body: { fontFamily: 'NotoSans400', fontSize: 16, lineHeight: 24 },
  button: { fontFamily: 'NotoSans600', fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: 'NotoSans400', fontSize: 13, lineHeight: 20 },
} as const;
