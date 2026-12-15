/** What the app proposes: over-the-air update first, then the store; never in development. */

jest.mock('expo-updates', () => ({
  __esModule: true,
  isEnabled: true,
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
}));
jest.mock('expo-in-app-updates', () => ({ checkForUpdate: jest.fn(), startUpdate: jest.fn() }));
jest.mock('expo', () => ({ requireOptionalNativeModule: jest.fn() }));

import { Platform } from 'react-native';
import { applyOtaUpdate, checkForUpdates, startStoreUpdate } from '../src/services/appUpdates';
import { __setStoreForTests, type RuntimeProfile } from 'mobile-app-multiplatform-compliance';
import { runtimeProfile } from 'mobile-app-multiplatform-compliance/core';

type Mocked = Record<string, jest.Mock> & { isEnabled: boolean };
const updates = jest.requireMock('expo-updates') as Mocked;
const inApp = jest.requireMock('expo-in-app-updates') as Mocked;
const expo = jest.requireMock('expo') as Mocked;

const g = globalThis as { __DEV__?: boolean };
const dev = g.__DEV__;

beforeEach(() => {
  jest.clearAllMocks();
  __setStoreForTests(store('play'));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  g.__DEV__ = false;
  updates.isEnabled = true;
  expo.requireOptionalNativeModule.mockReturnValue({});
  updates.checkForUpdateAsync.mockResolvedValue({ isAvailable: false });
  inApp.checkForUpdate.mockResolvedValue({ updateAvailable: false });
});

afterEach(() => {
  __setStoreForTests();
  jest.restoreAllMocks();
});

afterAll(() => {
  g.__DEV__ = dev;
});

const store = (id: string): RuntimeProfile => runtimeProfile(id);

test('a new over-the-air update is downloaded and proposed', async () => {
  updates.checkForUpdateAsync.mockResolvedValue({ isAvailable: true });
  updates.fetchUpdateAsync.mockResolvedValue({ isNew: true });
  await expect(checkForUpdates()).resolves.toBe('ota');
  expect(inApp.checkForUpdate).not.toHaveBeenCalled();
});

test('a newer store version is proposed when there is no over-the-air update', async () => {
  inApp.checkForUpdate.mockResolvedValue({ updateAvailable: true });
  await expect(checkForUpdates()).resolves.toBe('store');
});

test('nothing new: nothing proposed', async () => {
  await expect(checkForUpdates()).resolves.toBeNull();
});

test('an over-the-air failure still checks the store', async () => {
  updates.checkForUpdateAsync.mockRejectedValue(new Error('offline'));
  inApp.checkForUpdate.mockResolvedValue({ updateAvailable: true });
  await expect(checkForUpdates()).resolves.toBe('store');
});

test('a store failure is not an error for the app', async () => {
  inApp.checkForUpdate.mockRejectedValue(new Error('not installed from Play'));
  await expect(checkForUpdates()).resolves.toBeNull();
});

test('development builds and Expo Go never check', async () => {
  g.__DEV__ = true;
  await expect(checkForUpdates()).resolves.toBeNull();
  expect(updates.checkForUpdateAsync).not.toHaveBeenCalled();
  expect(inApp.checkForUpdate).not.toHaveBeenCalled();
});

test('builds without updates or the store module skip those checks', async () => {
  updates.isEnabled = false;
  expo.requireOptionalNativeModule.mockReturnValue(null);
  await expect(checkForUpdates()).resolves.toBeNull();
  expect(updates.checkForUpdateAsync).not.toHaveBeenCalled();
  expect(inApp.checkForUpdate).not.toHaveBeenCalled();
});

test('applying: restart for over the air, flexible store update otherwise', async () => {
  await applyOtaUpdate();
  expect(updates.reloadAsync).toHaveBeenCalled();
  await startStoreUpdate();
  expect(inApp.startUpdate).toHaveBeenCalledWith(false);
});

test('an Android store other than Play: no over-the-air update, no Play update, no prompt', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  __setStoreForTests(store('galaxy'));
  updates.checkForUpdateAsync.mockResolvedValue({ isAvailable: true });
  inApp.checkForUpdate.mockResolvedValue({ updateAvailable: true });
  await expect(checkForUpdates()).resolves.toBeNull();
  expect(updates.checkForUpdateAsync).not.toHaveBeenCalled();
  expect(inApp.checkForUpdate).not.toHaveBeenCalled();
});
