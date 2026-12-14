import React from 'react';
import { Text, View } from 'react-native';
import useStyles, { type FrameSize } from './styles';

interface Props {
  title: string;
  hint: string;
  /** Size of the clear frame; cropToOverlayFrame crops the photo to the same box. */
  frame: FrameSize;
  /** Optional step marker shown above the title, e.g. "Step 1 of 2". */
  step?: string;
}

/**
 * Dims everything outside a centered frame and marks the frame with corner
 * brackets, so the user knows where to place the text to read.
 */
const CameraOverlay: React.FC<Props> = ({ title, hint, frame, step }) => {
  const styles = useStyles();
  return (
  <View style={styles.container} pointerEvents="none">
    <View style={styles.topMask}>
      {step ? <Text style={styles.step}>{step}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint}>{hint}</Text>
    </View>
    <View style={[styles.middle, { height: frame.height }]}>
      <View style={styles.sideMask} />
      <View style={frame}>
        <View style={[styles.corner, styles.cornerTL]} />
        <View style={[styles.corner, styles.cornerTR]} />
        <View style={[styles.corner, styles.cornerBL]} />
        <View style={[styles.corner, styles.cornerBR]} />
      </View>
      <View style={styles.sideMask} />
    </View>
    <View style={styles.bottomMask} />
  </View>
  );
};

export default CameraOverlay;
