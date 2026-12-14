/**
 * Which AdMob units the app shows (ads code: @mps/mobile-ads, from the
 * multiplatform-payment-systems submodule in vendor/).
 *
 * - development and preview builds: Google's test units (AdMob forbids
 *   showing real ads to the developer while testing).
 * - production: the units in EXPO_PUBLIC_ADMOB_BANNER_ANDROID / _IOS, set on
 *   EAS. Without them, no ads.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { testUnits, type AdUnits } from '@mps/mobile-ads';

export function adUnits(
  variant: unknown = Constants.expoConfig?.extra?.appVariant,
  os: string = Platform.OS,
): AdUnits {
  if (variant !== 'production') return testUnits();
  const banner = os === 'ios' ? process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS : process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID;
  return { banner: banner?.trim() || undefined };
}
