import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

export default themed(() => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
  },
  brand: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.md,
  },
  logo: {
    width: 68,
    height: 68,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    ...type.title,
    textAlign: 'center',
    paddingLeft: type.title.letterSpacing,
  },
  version: {
    ...type.mono,
  },
  section: {
    gap: spacing.md,
  },
  heading: {
    ...type.subhead,
  },
  credit: {
    gap: spacing.xs,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  creditText: {
    ...type.caption,
    fontSize: 14,
    lineHeight: 20,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  link: {
    ...type.caption,
    color: colors.accentText,
    textDecorationLine: 'underline',
  },
}));
