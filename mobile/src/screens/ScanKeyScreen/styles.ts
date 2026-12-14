import { StyleSheet } from 'react-native';
import { colors, radius, spacing, type, themed } from '../../theme';

const SHUTTER = 78;

export default themed(() => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  preview: {
    ...StyleSheet.absoluteFill,
  },
  close: {
    position: 'absolute',
    right: spacing.lg,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.scrim,
  },
  controls: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.panel,
    borderTopWidth: 2,
    borderTopColor: colors.accent,
  },
  message: {
    ...type.caption,
    fontSize: 14,
    textAlign: 'center',
  },
  shutter: {
    width: SHUTTER,
    height: SHUTTER,
    borderRadius: radius.round,
    borderWidth: 4,
    borderColor: colors.textBright,
    padding: 5,
  },
  shutterPressed: {
    transform: [{ scale: 0.94 }],
  },
  shutterInner: {
    flex: 1,
    borderRadius: radius.round,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.bg,
  },
}));
