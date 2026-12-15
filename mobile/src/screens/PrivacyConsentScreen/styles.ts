import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

export default themed(() => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.xl,
  },
  title: {
    ...type.title,
    marginBottom: spacing.lg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  body: {
    ...type.body,
  },
  item: {
    ...type.body,
    paddingLeft: spacing.sm,
  },
  link: {
    ...type.bodyBold,
    color: colors.accentText,
    textDecorationLine: 'underline',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingTop: spacing.md,
  },
  button: {
    flex: 1,
  },
}));
