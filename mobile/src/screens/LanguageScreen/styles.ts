import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

export default themed(() => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  name: {
    ...type.body,
    flex: 1,
  },
  nameSelected: {
    ...type.bodyBold,
    color: colors.textBright,
  },
  code: {
    ...type.mono,
  },
}));
