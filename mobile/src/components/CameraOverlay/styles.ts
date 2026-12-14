import { StyleSheet } from 'react-native';
import { colors, spacing, type, themed } from '../../theme';

export interface FrameSize {
  width: number;
  height: number;
}

/** Scan frames: a wide strip for a catalog number, taller for a title or name. */
export const FRAMES = {
  catno: { width: 310, height: 90 },
  text: { width: 310, height: 140 },
} satisfies Record<string, FrameSize>;

const CORNER = 22;
const CORNER_WIDTH = 3;

const useStyles = themed(() => StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'column',
  },
  topMask: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    gap: spacing.xs,
  },
  step: {
    ...type.overline,
    fontSize: 13,
    color: colors.accentText,
  },
  title: {
    ...type.title,
    color: colors.onMedia,
    textAlign: 'center',
  },
  hint: {
    ...type.caption,
    fontSize: 14,
    color: colors.onMediaMuted,
    textAlign: 'center',
  },
  middle: {
    flexDirection: 'row',
  },
  sideMask: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderColor: colors.accent,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
  },
  bottomMask: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
}));

export default useStyles;
