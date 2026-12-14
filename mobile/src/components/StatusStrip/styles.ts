import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

const useStyles = themed(() => StyleSheet.create({
  container: {
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  message: {
    ...type.caption,
    flex: 1,
  },
  aside: {
    ...type.mono,
    fontSize: 12,
  },
}));

export default useStyles;
