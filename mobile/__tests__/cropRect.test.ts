import { computeCropRect } from '../src/utils/cropRect';

describe('computeCropRect', () => {
  it('maps a centered frame back to image pixels at 1:1 scale', () => {
    expect(
      computeCropRect({ width: 400, height: 800 }, { width: 400, height: 800 }, { width: 200, height: 100 }),
    ).toEqual({ originX: 100, originY: 350, width: 200, height: 100 });
  });

  it('accounts for the image being scaled down to the view', () => {
    // 4000×8000 photo shown in a 400×800 view: scale 0.1.
    expect(
      computeCropRect({ width: 4000, height: 8000 }, { width: 400, height: 800 }, { width: 200, height: 100 }),
    ).toEqual({ originX: 1000, originY: 3500, width: 2000, height: 1000 });
  });

  it('accounts for the overflow cropped by "cover" scaling', () => {
    // 3000×4000 (3:4) in a 300×600 (1:2) view: scale 0.15 by height, the
    // displayed image is 450 wide, so 75 px overflow on each side.
    const rect = computeCropRect({ width: 3000, height: 4000 }, { width: 300, height: 600 }, { width: 150, height: 60 })!;
    expect(rect).toEqual({ originX: 1000, originY: 1800, width: 1000, height: 400 });
  });

  it('keeps the rectangle inside the image', () => {
    const rect = computeCropRect({ width: 100, height: 100 }, { width: 100, height: 100 }, { width: 500, height: 500 })!;
    expect(rect.originX).toBeGreaterThanOrEqual(0);
    expect(rect.originY).toBeGreaterThanOrEqual(0);
    expect(rect.originX + rect.width).toBeLessThanOrEqual(100);
    expect(rect.originY + rect.height).toBeLessThanOrEqual(100);
    expect(rect.width).toBeGreaterThanOrEqual(1);
  });

  it('returns null when a size is unknown', () => {
    expect(computeCropRect({ width: 0, height: 10 }, { width: 10, height: 10 }, { width: 5, height: 5 })).toBeNull();
    expect(computeCropRect({ width: 10, height: 10 }, { width: 10, height: 0 }, { width: 5, height: 5 })).toBeNull();
  });
});
