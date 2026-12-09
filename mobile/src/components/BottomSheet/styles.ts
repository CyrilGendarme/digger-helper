import { StyleSheet } from 'react-native';
import { colors, spacing, type } from '../../theme';

/** Square panel with the kit's red top rule, like the AppShell underline. */
const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.scrim,
  },
  sheet: {
    backgroundColor: colors.panel,
    borderTopWidth: 2,
    borderTopColor: colors.accent,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 3,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.sm,
  },
  title: {
    ...type.title,
  },
  subtitle: {
    ...type.subhead,
    fontSize: 15,
    marginBottom: spacing.sm,
  },
});

export default styles;
