import { StyleSheet } from 'react-native';
import { colors, fonts, spacing, type } from '../../theme';

export default StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl + 4,
  },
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
  // AppShell's 2px brand underline, under the app name.
  titleRule: {
    width: 64,
    height: 2,
    backgroundColor: colors.accent,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  subtitle: {
    ...type.caption,
    fontSize: 15,
    marginBottom: spacing.xxl + spacing.sm,
  },
  inputWrap: {
    width: '100%',
    height: 56,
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
  inputWrapError: {
    borderColor: colors.danger,
  },
  input: {
    ...type.body,
    flex: 1,
    height: '100%',
    fontSize: 18,
  },
  inputFilled: {
    fontFamily: fonts.mono,
    letterSpacing: 2,
    color: colors.textBright,
  },
  // Square indicators, like the kit's check boxes.
  dots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: spacing.lg,
  },
  dot: {
    width: 10,
    height: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  dotFilled: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  errorText: {
    ...type.caption,
    color: colors.danger,
    minHeight: 18,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  button: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
});
