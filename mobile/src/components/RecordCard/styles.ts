import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

const useStyles = themed(() => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardSelected: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.accent,
    borderWidth: 2,
  },
  header: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  headerPressed: {
    opacity: 0.75,
  },
  selectionIcon: {
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  cover: {
    width: 96,
    height: 96,
  },
  coverPlaceholder: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  meta: {
    flex: 1,
    gap: 3,
  },
  title: {
    ...type.heading,
    fontSize: 17,
  },
  artist: {
    ...type.bodyBold,
    fontSize: 14,
    color: colors.textMuted,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  label: {
    ...type.caption,
    fontSize: 12,
    flexShrink: 1,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  tag: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  tagText: {
    ...type.caption,
    fontSize: 11,
  },
  tagCatno: {
    borderColor: colors.accentPressed,
  },
  tagCatnoText: {
    ...type.mono,
    fontSize: 11,
    color: colors.textBright,
  },

  // ── Marketplace prices ────────────────────────────────────
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.successBorder,
    backgroundColor: colors.successSoft,
  },
  priceValue: {
    ...type.mono,
    color: colors.success,
    fontSize: 18,
  },
  priceCaption: {
    ...type.caption,
    fontSize: 11,
  },
  forSale: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  forSaleText: {
    ...type.caption,
    fontSize: 12,
  },

  // ── Tracklist (kit table) ─────────────────────────────────
  tracklist: {
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  trackHead: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.panel,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  trackHeadText: {
    ...type.overline,
    fontSize: 13,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingVertical: 7,
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
  },
  trackRowAlt: {
    backgroundColor: colors.panel,
  },
  trackPosCol: {
    width: 30,
  },
  trackTitleCol: {
    flex: 1,
  },
  trackTimeCol: {
    width: 44,
    textAlign: 'right',
  },
  trackPos: {
    ...type.mono,
    fontSize: 12,
  },
  trackTitle: {
    ...type.body,
    fontSize: 14,
  },
  trackDuration: {
    ...type.mono,
    fontSize: 12,
  },

  // ── Footer actions ────────────────────────────────────────
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.xs,
  },
  actionText: {
    ...type.bodyBold,
    fontSize: 13,
    color: colors.textMuted,
  },
  actionTextAccent: {
    color: colors.accentText,
  },
}));

export default useStyles;
