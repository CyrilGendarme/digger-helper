import { StyleSheet } from 'react-native';
import { colors, fonts, spacing, type } from '../../theme';

export default StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl + 4,
  },
  // Same mark as the login screen, so launch and login read as one brand.
  logo: {
    width: 84,
    height: 84,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...type.display,
  },
  titleRule: {
    width: 64,
    height: 2,
    backgroundColor: colors.accent,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  // Matches Followed's "by popuri" link: DM Sans 12px, muted grey.
  byline: {
    fontFamily: fonts.text,
    fontSize: 12,
    color: colors.textMuted,
  },
  bylinePressed: {
    color: colors.accentText,
  },
  spinner: {
    height: 24,
    marginTop: spacing.xxl,
    justifyContent: 'center',
  },
});
