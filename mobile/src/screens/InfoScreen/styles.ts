import { StyleSheet } from 'react-native';
import { colors, spacing, type } from '../../theme';

const styles = StyleSheet.create({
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

  // ── Query summary ───────────────────────────────────────
  queryBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  queryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  queryText: {
    ...type.bodyBold,
    fontSize: 13,
    flexShrink: 1,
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

  retry: {
    alignSelf: 'center',
    marginTop: spacing.xl,
  },
});

export default styles;
