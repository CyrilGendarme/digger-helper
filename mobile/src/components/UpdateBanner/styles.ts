import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

const useStyles = themed(() => StyleSheet.create({
  container: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    elevation: 6,
  },
  message: type.bodyBold,
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  button: {
    minHeight: 40,
  },
}));

export default useStyles;
