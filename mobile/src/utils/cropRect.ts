export interface Size {
  width: number;
  height: number;
}

export interface CropRect {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Pixel rectangle of `image` that sits under a `frame`-sized box centered in a
 * `view` showing the image with "cover" scaling (as the camera preview does).
 * Returns null when a size is unknown (0), in which case nothing can be cropped.
 */
export function computeCropRect(image: Size, view: Size, frame: Size): CropRect | null {
  if (!view.width || !view.height || !image.width || !image.height) {
    return null;
  }

  // "cover": the image is scaled to fill the view, overflow cropped equally.
  const scale = Math.max(view.width / image.width, view.height / image.height);
  const offsetX = (image.width * scale - view.width) / 2;
  const offsetY = (image.height * scale - view.height) / 2;

  const frameX = (view.width - frame.width) / 2;
  const frameY = (view.height - frame.height) / 2;

  const originX = clamp(Math.round((frameX + offsetX) / scale), 0, image.width - 1);
  const originY = clamp(Math.round((frameY + offsetY) / scale), 0, image.height - 1);
  const width = clamp(Math.round(frame.width / scale), 1, image.width - originX);
  const height = clamp(Math.round(frame.height / scale), 1, image.height - originY);

  return { originX, originY, width, height };
}
