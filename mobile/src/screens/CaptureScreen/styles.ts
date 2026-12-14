import { StyleSheet } from 'react-native';
import { colors, radius, spacing, type, themed } from '../../theme';

const SHUTTER = 78;

const useStyles = themed(() => StyleSheet.create({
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

  // ── Bottom controls (kit panel with the red rule on top) ──
  settingsButton: {
    position: 'absolute',
    right: spacing.lg,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.scrim,
  },
  // Display settings: bottom left of the camera view, clear of the scan frame.
  quickSettings: {
    position: 'absolute',
    left: spacing.lg,
    bottom: spacing.lg,
  },
  // Discogs token missing: the one setting searches need.
  settingsBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    backgroundColor: colors.accent,
  },
  controls: {
    backgroundColor: colors.panel,
    borderTopWidth: 2,
    borderTopColor: colors.accent,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  // Kit segmented control: square, 1px border, red when selected.
  modeSwitch: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceRaised,
  },
  modeOptionActive: {
    backgroundColor: colors.accent,
  },
  modeLabel: {
    ...type.overline,
    fontSize: 14,
  },
  modeLabelActive: {
    color: colors.onAccent,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // The shutter keeps its round camera form: the one non-square control.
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
  shutterInnerBusy: {
    backgroundColor: colors.accentPressed,
  },
  sideAction: {
    width: 72,
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  sideIcon: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sideIconActive: {
    backgroundColor: colors.accentPressed,
    borderColor: colors.accent,
  },
  sideLabel: {
    ...type.overline,
    fontSize: 13,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.accentPressed,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  errorText: {
    ...type.caption,
    flex: 1,
    color: colors.danger,
  },

  // ── Permission states ─────────────────────────────────────
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg,
    gap: spacing.md,
    padding: spacing.xl,
  },
  permissionIcon: {
    width: 76,
    height: 76,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  permissionTitle: {
    ...type.title,
    textAlign: 'center',
  },
  permissionText: {
    ...type.caption,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 320,
  },
  permissionActions: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
}));

export default useStyles;
