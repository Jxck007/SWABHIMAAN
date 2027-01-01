import { colors } from '../ui/tokens';

// Market Fresh × Harvest Pop aliases backed by canonical UI tokens.
export const fresh = {
  cream: colors.canvas,
  surface: colors.surface,
  ink: colors.text,
  muted: colors.secondary,
  forest: colors.primary,
  lime: colors.action,
  limePressed: colors.actionPressed,
  limeSoft: colors.primarySoft,
  mango: colors.mango,
  edge: colors.border,
  fieldEdge: colors.controlBorder,
  focus: colors.focus,
  // eslint-disable-next-line no-restricted-syntax -- token alias file
  white: '#FFFFFF',
} as const;
