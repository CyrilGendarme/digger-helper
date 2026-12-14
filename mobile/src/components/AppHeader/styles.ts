import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

export const HEADER_HEIGHT = 56;

const useStyles = themed(() => StyleSheet.create({
  container: {
    backgroundColor: colors.panel,
  },
  bar: {
    height: HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  back: {
    width: 36,
    height: 36,
    marginLeft: -spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  backPressed: {
    backgroundColor: colors.surfacePressed,
    borderColor: colors.textMuted,
  },
  title: {
    ...type.title,
    flex: 1,
  },
  underline: {
    height: 2,
    backgroundColor: colors.accent,
  },
}));

export default useStyles;
