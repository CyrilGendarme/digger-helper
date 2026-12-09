import { StyleSheet } from 'react-native';
import { colors, fonts, spacing, type } from '../../theme';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  // ── List ──────────────────────────────────────────────
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  intro: {
    ...type.caption,
    fontSize: 14,
    marginTop: spacing.md,
  },
  sectionHeader: {
    ...type.subhead,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
    borderColor: colors.textMuted,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowType: {
    ...type.overline,
    fontSize: 13,
  },
  rowText: {
    ...type.bodyBold,
    fontSize: 17,
    color: colors.textBright,
  },
  rowTextMono: {
    fontFamily: fonts.mono,
    letterSpacing: 0.5,
  },
  rowTextSkipped: {
    color: colors.textFaint,
    textDecorationLine: 'line-through',
  },
  typeBadge: {
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Empty state ───────────────────────────────────────
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xxl,
    gap: spacing.sm,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    ...type.title,
    textAlign: 'center',
  },
  emptyText: {
    ...type.caption,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 300,
  },

  // ── Footer (kit panel) ────────────────────────────────
  footer: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.panel,
  },
  footerButton: {
    flex: 1,
  },

  // ── Sheets ────────────────────────────────────────────
  options: {
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  optionPressed: {
    backgroundColor: colors.surfacePressed,
  },
  optionText: {
    ...type.bodyBold,
    flex: 1,
  },
  textInput: {
    ...type.body,
    fontSize: 16,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    marginBottom: spacing.sm,
  },
  textInputFocused: {
    borderColor: colors.accent,
  },
  sheetButton: {
    marginTop: spacing.md,
  },
});

export default styles;
