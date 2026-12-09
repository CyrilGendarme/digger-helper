import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { LayoutRectangle } from 'react-native';

import { FRAME_H, FRAME_W } from '../components/CameraOverlay/styles';
import { computeCropRect } from './cropRect';

type CapturedPhoto = {
  uri: string;
  width: number;
  height: number;
};

/** Crop a captured photo to the on-screen overlay frame; returns the new URI. */
export async function cropToOverlayFrame(
  photo: CapturedPhoto,
  previewLayout: LayoutRectangle,
): Promise<string> {
  const rect = computeCropRect(photo, previewLayout, { width: FRAME_W, height: FRAME_H });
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
