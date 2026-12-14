import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

export default themed(() => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  intro: {
    ...type.caption,
    fontSize: 14,
  },
  field: {
    gap: spacing.sm,
  },
  label: {
    ...type.overline,
  },
  inputWrap: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  inputWrapFocused: {
    borderColor: colors.accent,
  },
  input: {
    ...type.body,
    flex: 1,
    height: '100%',
  },
  help: {
    ...type.caption,
  },
  link: {
    ...type.caption,
    color: colors.accentText,
    textDecorationLine: 'underline',
  },
  scanned: {
    ...type.caption,
    color: colors.warning,
  },
  warning: {
    ...type.caption,
    color: colors.warning,
  },
  errorText: {
    ...type.caption,
    color: colors.danger,
    minHeight: 18,
  },
}));
