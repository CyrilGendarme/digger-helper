import { StyleSheet, Dimensions } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

const { width } = Dimensions.get('window');
// 16:9 ratio for the video area
const PLAYER_HEIGHT = Math.round((width * 9) / 16);

const useStyles = themed(() => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  // ── Header (kit AppShell: panel + red underline) ──────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    gap: spacing.md,
    backgroundColor: colors.panel,
  },
  headerRule: {
    height: 2,
    backgroundColor: colors.accent,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    ...type.heading,
    flex: 1,
    fontSize: 15,
    textAlign: 'center',
  },

  // ── Player area ───────────────────────────────────────────
  playerWrapper: {
    width,
    height: PLAYER_HEIGHT,
    backgroundColor: '#000',
  },
  webview: {
    flex: 1,
    backgroundColor: '#000',
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    zIndex: 10,
  },

  // ── Error state ───────────────────────────────────────────
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  errorTitle: {
    ...type.title,
    fontSize: 20,
    textAlign: 'center',
  },
  errorText: {
    ...type.caption,
    fontSize: 14,
    textAlign: 'center',
  },
  errorButton: {
    minHeight: 44,
  },

  // ── Footer ────────────────────────────────────────────────
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  platformBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  platformBadgeText: {
    ...type.overline,
    fontSize: 13,
  },
  footerUrl: {
    ...type.mono,
    flex: 1,
    fontSize: 11,
  },
}));

export default useStyles;
