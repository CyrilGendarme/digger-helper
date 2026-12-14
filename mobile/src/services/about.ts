import { Platform } from 'react-native';

export const POPURI_URL = 'https://www.popuri.fm';

/**
 * "More apps": the developer page in this phone's store, from
 * EXPO_PUBLIC_MORE_APPS_ANDROID / EXPO_PUBLIC_MORE_APPS_IOS (set on EAS), else popuri.fm.
 */
export function moreAppsUrl(os: string = Platform.OS): string {
  const url = os === 'ios'
    ? process.env.EXPO_PUBLIC_MORE_APPS_IOS
    : process.env.EXPO_PUBLIC_MORE_APPS_ANDROID;
  return url?.trim() || POPURI_URL;
}
