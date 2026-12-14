/**
 * Layout direction. React Native mirrors the layout for right-to-left
 * languages only after a restart, so changing to or from one restarts the app.
 */
import { DevSettings, I18nManager } from 'react-native';
import * as Updates from 'expo-updates';

/** Sets the direction for the next start; true if it differs from the current one. */
export function setDirection(rtl: boolean): boolean {
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  return I18nManager.isRTL !== rtl;
}

export function restartApp(): void {
  if (__DEV__) {
    DevSettings.reload();
    return;
  }
  Updates.reloadAsync().catch((e) => console.warn('[direction] restart', e));
}
