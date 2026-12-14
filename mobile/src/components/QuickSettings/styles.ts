import { StyleSheet } from 'react-native';
import { colors, fonts, spacing, themed } from '../../theme';

export default themed(() => StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  // Same square, dimmed button as the settings gear: readable on any camera image.
  button: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.scrim,
  },
  pressed: {
    backgroundColor: colors.accentPressed,
  },
  active: {
    backgroundColor: colors.accent,
  },
  language: {
    fontFamily: fonts.textBold,
    fontSize: 13,
    letterSpacing: 1,
    color: colors.onMedia,
  },
}));
