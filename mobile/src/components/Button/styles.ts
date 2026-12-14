import { StyleSheet } from 'react-native';
import { colors, fonts, spacing, themed } from '../../theme';

/** Square, 1px-bordered buttons with the kit's pressed / disabled states. */
const useStyles = themed(() => StyleSheet.create({
  base: {
    minHeight: 50,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: 1,
  },
  primary: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  primaryPressed: {
    backgroundColor: colors.accentPressed,
    borderColor: colors.accentPressed,
  },
  primaryDisabled: {
    backgroundColor: colors.accentPressed,
    borderColor: colors.accentPressed,
  },
  secondary: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
  },
  secondaryPressed: {
    backgroundColor: colors.surfacePressed,
    borderColor: colors.textMuted,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  ghostPressed: {
    backgroundColor: colors.surfacePressed,
  },
  danger: {
    backgroundColor: colors.bg,
    borderColor: colors.accentPressed,
  },
  dangerPressed: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.accent,
  },
  success: {
    backgroundColor: colors.bg,
    borderColor: colors.successBorder,
  },
  successPressed: {
    backgroundColor: colors.successSoft,
  },
  disabled: {
    backgroundColor: colors.panel,
    borderColor: colors.border,
  },
  label: {
    fontFamily: fonts.textBold,
    fontSize: 15,
  },
}));

export default useStyles;
