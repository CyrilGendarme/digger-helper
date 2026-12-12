import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { LayoutRectangle } from 'react-native';

import type { FrameSize } from '../components/CameraOverlay/styles';
import { computeCropRect } from './cropRect';

type CapturedPhoto = {
  uri: string;
  width: number;
  height: number;
};

/**
 * The crop is a bit larger than the drawn frame, so text that pokes slightly
 * out of it is still read whole (the OCR demotes text cut by the crop's edge).
 */
export const CROP_MARGIN = { width: 1.1, height: 1.35 };

/** Crop a captured photo to the on-screen overlay frame (plus margin); returns the new URI. */
export async function cropToOverlayFrame(
  photo: CapturedPhoto,
  previewLayout: LayoutRectangle,
  frame: FrameSize,
): Promise<string> {
  const rect = computeCropRect(photo, previewLayout, {
    width: frame.width * CROP_MARGIN.width,
    height: frame.height * CROP_MARGIN.height,
  });
  if (!rect) {
    return photo.uri;
  }

  const context = ImageManipulator.manipulate(photo.uri).crop(rect);
  const image = await context.renderAsync();
  try {
    const cropped = await image.saveAsync({ compress: 0.95, format: SaveFormat.JPEG });
    return cropped.uri;
  } finally {
    // Free the native image buffers right away rather than waiting for GC.
    image.release();
    context.release();
  }
}
