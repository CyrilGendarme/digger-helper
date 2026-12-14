import { StyleSheet } from 'react-native';
import { colors, fonts, spacing, themed } from '../../theme';

export const SEARCH_HEIGHT = 54;

const useStyles = themed(() => StyleSheet.create({
  container: {
    height: SEARCH_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  containerFocused: {
    borderColor: colors.accent,
  },
  thumb: {
    width: 64,
    height: SEARCH_HEIGHT - 2,
    backgroundColor: colors.panel,
  },
  icon: {
    marginLeft: spacing.md,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingHorizontal: spacing.md,
    fontFamily: fonts.mono,
    fontSize: 17,
    letterSpacing: 0.5,
    color: colors.textBright,
  },
  clear: {
    paddingHorizontal: spacing.sm,
  },
  submit: {
    width: SEARCH_HEIGHT - 2,
    height: SEARCH_HEIGHT - 2,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitPressed: {
    backgroundColor: colors.accentPressed,
  },
}));

export default useStyles;
