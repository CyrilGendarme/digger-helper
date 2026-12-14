import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

const useStyles = themed(() => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  list: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
  },

  // ── Pinned search area ─────────────────────────────────
  searchArea: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  suggestions: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  suggestionsLabel: {
    ...type.overline,
    fontSize: 13,
  },
  suggestion: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  suggestionPressed: {
    backgroundColor: colors.accentPressed,
    borderColor: colors.accent,
  },
  suggestionText: {
    ...type.mono,
    fontSize: 14,
    color: colors.textBright,
  },

  // ── Section headers (kit HeaderLabel + separator) ───────
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...type.subhead,
    fontSize: 20,
  },
  countPill: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countText: {
    ...type.mono,
    fontSize: 12,
    color: colors.text,
  },
  sectionRule: {
    flex: 1,
    height: 1,
    backgroundColor: colors.separator,
  },

  // ── Loading / empty / error ─────────────────────────────
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    marginBottom: spacing.sm,
  },
  statusText: {
    ...type.caption,
    flex: 1,
  },
  // Kit "danger" style: dark fill, red border, danger text.
  errorCard: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.accentPressed,
  },
  errorText: {
    ...type.caption,
    color: colors.danger,
    flex: 1,
  },

  scanAgain: {
    marginTop: spacing.xl,
  },
}));

export default useStyles;
