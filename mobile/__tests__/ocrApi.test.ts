import { ImageManipulator } from 'expo-image-manipulator';

import type { MlText } from '../src/services/ocrApi';

const mockRecognize = jest.fn();
let mockModule: { recognizeText: jest.Mock } | null = { recognizeText: mockRecognize };

jest.mock('expo', () => ({ requireOptionalNativeModule: () => mockModule }));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: jest.fn() },
}));

/** An image manipulator stand-in: tracks rotation and scale, "saves" to a descriptive uri. */
function fakeManipulator(width: number, height: number) {
  jest.mocked(ImageManipulator.manipulate).mockImplementation(((uri: string) => {
    let w = width;
    let h = height;
    let rotate = 0;
    const ref = () => ({
      width: w,
      height: h,
      release: jest.fn(),
      saveAsync: jest.fn(async () => ({ uri: `${uri}#r${rotate}w${w}`, width: w, height: h })),
    });
    const ctx = {
      rotate: (deg: number) => {
        rotate = deg;
        if (deg % 180) [w, h] = [h, w];
        return ctx;
      },
      resize: ({ width: nw }: { width: number }) => {
        h = Math.round((h * nw) / w);
        w = nw;
        return ctx;
      },
      renderAsync: jest.fn(async () => ref()),
      release: jest.fn(),
    };
    return ctx;
  }) as never);
}

const line = (text: string, left: number, top: number, words: string[] = [text]): MlText['blocks'][0] => {
  const width = 20 * text.length;
  const elements = words.map((w, i) => ({
    text: w,
    frame: { left: left + (i * width) / words.length, top, right: left + ((i + 1) * width) / words.length, bottom: top + 30 },
  }));
  return { text, frame: { left, top, right: left + width, bottom: top + 30 }, lines: [{ text, frame: { left, top, right: left + width, bottom: top + 30 }, elements }] };
};
const mlText = (...blocks: MlText['blocks']): MlText => ({ text: blocks.map((b) => b.text).join('\n'), blocks });

function load() {
  let mod!: typeof import('../src/services/ocrApi');
  jest.isolateModules(() => {
    mod = require('../src/services/ocrApi');
  });
  return mod;
}

beforeEach(() => {
  mockRecognize.mockReset();
  mockModule = { recognizeText: mockRecognize };
});

it('reads the catalog number and ranks it first', async () => {
  fakeManipulator(400, 120);
  mockRecognize.mockResolvedValue(mlText(line('CAT NO. TRU 123', 10, 40, ['CAT', 'NO.', 'TRU', '123']), line('stereo', 10, 85)));
  const { extractTextFromImage } = load();

  const result = await extractTextFromImage('file:///crop.jpg', 'catno');

  expect(result.blocks.length).toBeGreaterThan(0);
  expect(result.raw_text).toContain('TRU 123');
  // Full size, then the smaller voter.
  expect(mockRecognize.mock.calls.map((c) => c[0])).toEqual(['file:///crop.jpg', 'file:///crop.jpg#r0w267']);
});

it('reads a tall crop in the orientation that gives the best text', async () => {
  fakeManipulator(120, 400);
  mockRecognize.mockImplementation(async (uri: string) =>
    uri.includes('#r90') ? mlText(line('TRU123', 20, 40)) : mlText(line('l', 5, 5)),
  );
  const { extractTextFromImage } = load();

  const result = await extractTextFromImage('file:///tall.jpg');

  expect(result.blocks[0].text).toBe('TRU123');
  const uris = mockRecognize.mock.calls.map((c) => c[0]);
  expect(uris.slice(0, 3)).toEqual(['file:///tall.jpg', 'file:///tall.jpg#r90w400', 'file:///tall.jpg#r270w400']);
  expect(uris[3]).toMatch(/#r90w267$/); // smaller voter, same orientation
});

it('explains that Expo Go cannot read text', async () => {
  mockModule = null;
  const { extractTextFromImage, onDeviceOcrAvailable, OcrUnavailable } = load();
  expect(onDeviceOcrAvailable()).toBe(false);
  await expect(extractTextFromImage('file:///crop.jpg')).rejects.toBeInstanceOf(OcrUnavailable);
});

it('takes slope and letter height of a line from its words', () => {
  const { linesAsBoxes } = load();
  const text = mlText({
    text: 'A B',
    frame: { left: 0, top: 0, right: 200, bottom: 60 },
    lines: [{
      text: 'A B',
      frame: { left: 0, top: 0, right: 200, bottom: 60 },
      elements: [
        { text: 'A', frame: { left: 0, top: 0, right: 50, bottom: 20 } },
        { text: 'B', frame: { left: 150, top: 40, right: 200, bottom: 60 } },
      ],
    }],
  });
  const { lines, words } = linesAsBoxes(text);
  expect(lines[0].slope).toBeCloseTo(40 / 150); // centre to centre
  expect(lines[0].glyphHeight).toBe(20);
  expect(words[0]).toHaveLength(2);
});
