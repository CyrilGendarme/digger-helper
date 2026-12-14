import { findKey } from '../src/utils/apiKeys';

// Made-up keys with the real shapes.
const YT = 'AIzaSyD3m0-Fake_Key0123456789abcdefghij';
const DISCOGS = 'aBcDeFgHiJ0123456789kLmNoPqRsTuVwXyZ4567';

test('the shapes are right', () => {
  expect(YT).toHaveLength(39);
  expect(DISCOGS).toHaveLength(40);
});

test('YouTube: the key among other text on the screen', () => {
  expect(findKey('youtube', ['API keys', `Key ${YT} Copy`, 'Restrictions'])).toBe(YT);
});

test('YouTube: a key wrapped onto the next line, or split by a space', () => {
  expect(findKey('youtube', [YT.slice(0, 20), YT.slice(20)])).toBe(YT);
  expect(findKey('youtube', [`${YT.slice(0, 12)} ${YT.slice(12)}`])).toBe(YT);
});

test('Discogs: the 40-character token, not words or the app name', () => {
  expect(findKey('discogs', ['Personal access token', DISCOGS, 'Generate new token'])).toBe(DISCOGS);
  expect(findKey('discogs', [`Your token: ${DISCOGS}`])).toBe(DISCOGS);
});

test('Discogs: a token wrapped onto the next line', () => {
  expect(findKey('discogs', [DISCOGS.slice(0, 25), DISCOGS.slice(25)])).toBe(DISCOGS);
});

test('a QR code with just the key', () => {
  expect(findKey('youtube', [YT])).toBe(YT);
  expect(findKey('discogs', [DISCOGS])).toBe(DISCOGS);
});

test('nothing that looks like a key: nothing', () => {
  expect(findKey('youtube', ['AIza too short', DISCOGS])).toBeNull();
  expect(findKey('discogs', ['Settings', 'abcdefghijklmnopqrstuvwxyzabcdefghijklmn'])).toBeNull();
  expect(findKey('discogs', [`${DISCOGS}9`])).toBeNull();
});
