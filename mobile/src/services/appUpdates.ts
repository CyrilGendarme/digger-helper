/**
 * Updates the app proposes to the user.
 *
 * 1. Over the air (expo-updates): JavaScript and assets published by CI to the
 *    build's channel. Downloaded in the background, then applied by a restart.
 * 2. From the store (expo-in-app-updates): a newer native build in Google Play
 *    (Play's in-app update, downloaded and installed by Play) or in the App
 *    Store (its page opens over the app).
 *
 * Both do nothing in development and in Expo Go, and only run where the build's
 * store allows them (store catalogue: mobile-app-multiplatform-compliance).
 * Other Android stores update the app themselves: no prompt, no link to Play.
 */
import { requireOptionalNativeModule } from 'expo';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import { storeAllows } from 'mobile-app-multiplatform-compliance';

export type PendingUpdate = 'ota' | 'store' | null;

/** A new over-the-air update, downloaded and ready to apply with a restart. */
export async function fetchOtaUpdate(): Promise<boolean> {
  if (__DEV__ || !storeAllows('otaUpdates') || !Updates.isEnabled) return false;
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable) return false;
  const fetched = await Updates.fetchUpdateAsync();
  return fetched.isNew;
}

/** Restart into the downloaded over-the-air update. */
export function applyOtaUpdate(): Promise<void> {
  return Updates.reloadAsync();
}

type InAppUpdates = typeof import('expo-in-app-updates');

/** Play's in-app updates on Android (Play builds only), the App Store page on iOS. */
function storeUpdatesAllowed(os: string = Platform.OS): boolean {
  return os === 'ios' || storeAllows('playInAppUpdates');
}

function inAppUpdates(): InAppUpdates | null {
  // Left out of the native build for stores other than Play: check before requiring it.
  if (__DEV__ || !storeUpdatesAllowed() || !requireOptionalNativeModule('ExpoInAppUpdates')) return null;
  return require('expo-in-app-updates') as InAppUpdates;
}

/** Whether the store has a newer native version than this one. */
export async function storeUpdateAvailable(): Promise<boolean> {
  const lib = inAppUpdates();
  if (!lib) return false;
  const info = await lib.checkForUpdate();
  return info.updateAvailable;
}

/** Start the store update: Play downloads it in the background, iOS opens the App Store page. */
export async function startStoreUpdate(): Promise<void> {
  await inAppUpdates()?.startUpdate(false);
}

/** What to propose now: an over-the-air update first (no store round-trip), else a store one. */
export async function checkForUpdates(): Promise<PendingUpdate> {
  try {
    if (await fetchOtaUpdate()) return 'ota';
  } catch (e) {
    console.warn('[updates] over the air', e);
  }
  try {
    if (await storeUpdateAvailable()) return 'store';
  } catch (e) {
    console.warn('[updates] store', e);
  }
  return null;
}
