import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

const useStyles = themed(() => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
    borderColor: colors.textMuted,
  },
  thumb: {
    width: 88,
    height: 56,
  },
  thumbPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: {
    flex: 1,
    gap: 5,
  },
  title: {
    ...type.bodyBold,
    fontSize: 14,
    lineHeight: 19,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    ...type.caption,
    fontSize: 12,
    flexShrink: 1,
  },
  duration: {
    ...type.mono,
    fontSize: 12,
  },
  // Kit "success" outlined style for the Bandcamp buy price.
  price: {
    marginLeft: 'auto',
    borderWidth: 1,
    borderColor: colors.successBorder,
    backgroundColor: colors.successSoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  priceText: {
    ...type.mono,
    fontSize: 12,
    color: colors.success,
  },
  action: {
    width: 34,
    height: 34,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionPlay: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  playIcon: {
    marginLeft: 2, // optical centering of the triangle
  },
}));

export default useStyles;
