import { StyleSheet } from 'react-native';
import { colors, spacing, type } from '../../theme';

export const FRAME_W = 310; // wide rectangle for record-ref labels
export const FRAME_H = 90;

const CORNER = 22;
const CORNER_WIDTH = 3;

const styles = StyleSheet.create({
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
  title: {
    ...type.title,
    textAlign: 'center',
  },
  hint: {
    ...type.caption,
    fontSize: 14,
    color: colors.text,
    textAlign: 'center',
  },
  middle: {
    height: FRAME_H,
    flexDirection: 'row',
  },
  sideMask: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
  frame: {
    width: FRAME_W,
    height: FRAME_H,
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
});

export default styles;
