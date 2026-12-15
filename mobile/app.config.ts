/**
 * Expo app config: one codebase, three builds (APP_VARIANT, set per profile in eas.json).
 *
 *   development  Dev client (or Expo Go, without text reading).
 *   preview      Installable test build (APK, iOS ad hoc).
 *   production   App Store / Play Store build.
 *
 * The app is standalone: text reading (ML Kit), Discogs and YouTube all run on
 * the phone. No server is needed.
 *
 * Each variant has its own app id, so the three can sit side by side on a phone.
 * See DEPLOY.md for the release steps.
 *
 * Android stores: APP_STORE (set per EAS profile `store-<id>`, see eas.json)
 * picks the store a production Android build is for: play (default), galaxy,
 * huawei, xiaomi, vivo, tencent, honor, onestore, indus. The rules per store live
 * in mobile-app-multiplatform-compliance (vendor/); its plugin, last in the
 * list below, applies them. The app's own store settings: store-compliance.json.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import type { ConfigContext, ExpoConfig } from 'expo/config';
import { allows } from 'mobile-app-multiplatform-compliance/core';
import { loadAppConfig, storeFromEnv } from 'mobile-app-multiplatform-compliance/app-config';

type Variant = 'development' | 'preview' | 'production';

/**
 * Store identity: the Android package and iOS bundle identifier. It can never be
 * changed once the app is published. Override with APP_ID before the first release.
 */
const APP_ID = process.env.APP_ID ?? 'io.github.cyrilgendarme.diggerhelper';

/** From `eas init` (expo.dev project id). Fill in once; builds need it. */
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID ?? '';

const VARIANTS: Record<Variant, { idSuffix: string; name: string }> = {
  development: { idSuffix: '.dev', name: 'Digger Helper (dev)' },
  preview: { idSuffix: '.preview', name: 'Digger Helper (preview)' },
  production: { idSuffix: '', name: 'Digger Helper' },
};

/**
 * AdMob app ids (AdMob › Apps). Google's sample ids are fine for development and
 * preview builds; production needs yours (eas env, see DEPLOY.md).
 */
const ADMOB_SAMPLE = {
  android: 'ca-app-pub-3940256099942544~3347511713',
  ios: 'ca-app-pub-3940256099942544~1458002511',
};

function admobAppIds(v: Variant): { android: string; ios: string } {
  const android = process.env.ADMOB_ANDROID_APP_ID?.trim() || ADMOB_SAMPLE.android;
  const ios = process.env.ADMOB_IOS_APP_ID?.trim() || ADMOB_SAMPLE.ios;
  if (v === 'production' && (android === ADMOB_SAMPLE.android || ios === ADMOB_SAMPLE.ios)) {
    console.warn('[app.config] production build with AdMob sample app ids: set ADMOB_ANDROID_APP_ID and ADMOB_IOS_APP_ID.');
  }
  return { android, ios };
}

/**
 * The app's languages, with the texts the system shows for it (iOS camera
 * prompt). Generated from src/i18n/locales by `npm run i18n:native`.
 */
const NATIVE_LOCALES: Record<string, { ios: Record<string, string> }> = JSON.parse(
  readFileSync(join(__dirname, 'locales/native.json'), 'utf8'),
);
const LANGUAGE_TAGS = Object.keys(NATIVE_LOCALES);

const CAMERA_PERMISSION =
  'Digger Helper uses the camera to read the catalog number, title or artist printed on a record sleeve.';

function variant(): Variant {
  const value = process.env.APP_VARIANT ?? 'development';
  if (value === 'development' || value === 'preview' || value === 'production') return value;
  throw new Error(`APP_VARIANT must be development, preview or production (got "${value}").`);
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const v = variant();
  const id = APP_ID + VARIANTS[v].idSuffix;
  const admob = admobAppIds(v);
  // The Android store this build is for. AdMob's plugin is left out where the
  // store does not allow AdMob (no Google Play services, or mainland China).
  const store = storeFromEnv(loadAppConfig(__dirname));
  const withAdmob = allows(store, 'admob');

  return {
    ...config,
    name: VARIANTS[v].name,
    slug: 'digger-helper',
    scheme: 'diggerhelper',
    // Shown in the stores. CI sets APP_VERSION (1.0.<run number>) for store builds;
    // build numbers are kept by EAS (appVersionSource: remote).
    version: process.env.APP_VERSION?.trim() || '1.0.0',
    // Over-the-air updates reach only the builds whose native code they match:
    // the fingerprint changes with native code, never with JavaScript or the version.
    runtimeVersion: { policy: 'fingerprint' },
    ...(EAS_PROJECT_ID ? { updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` } } : {}),
    orientation: 'portrait',
    userInterfaceStyle: 'dark',
    backgroundColor: '#111111',
    icon: './assets/images/icon.png',
    ios: {
      bundleIdentifier: id,
      supportsTablet: false,
      infoPlist: {
        NSCameraUsageDescription: CAMERA_PERMISSION,
        // HTTPS only, no custom encryption: skips the export-compliance question.
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: id,
      adaptiveIcon: {
        foregroundImage: './assets/images/adaptive-icon.png',
        backgroundColor: '#111111',
      },
      permissions: ['android.permission.CAMERA'],
      // The camera library asks for the microphone by default; the app never records.
      // Expo's template adds the others; the app uses none of them, and store
      // reviews (Samsung, Huawei, the Chinese stores) ask for minimum permissions.
      // The development client keeps SYSTEM_ALERT_WINDOW for its menu.
      blockedPermissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        ...(v === 'development' ? [] : ['android.permission.SYSTEM_ALERT_WINDOW']),
      ],
    },
    // Per-language system texts; the stores and Android 13+ list every language.
    locales: NATIVE_LOCALES,
    web: {
      favicon: './assets/images/favicon.png',
    },
    plugins: [
      [
        'expo-camera',
        {
          cameraPermission: CAMERA_PERMISSION,
          microphonePermission: false,
          recordAudioAndroid: false,
        },
      ],
      ...(withAdmob
        ? [
            [
              'react-native-google-mobile-ads',
              {
                androidAppId: admob.android,
                iosAppId: admob.ios,
                // Nothing is measured before the consent form has been answered.
                delayAppMeasurementInit: true,
              },
            ] as [string, object],
          ]
        : []),
      ['expo-localization', { supportedLocales: LANGUAGE_TAGS }],
      'expo-secure-store',
      'expo-font',
      [
        'expo-splash-screen',
        {
          image: './assets/images/splash-icon.png',
          imageWidth: 200,
          backgroundColor: '#111111',
          resizeMode: 'contain',
        },
      ],
      // Last: it adjusts what the plugins above added, for the store of this build.
      'mobile-app-multiplatform-compliance',
    ],
    extra: {
      appVariant: v,
      ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
    },
  };
};
