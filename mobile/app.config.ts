/**
 * Expo app config: one codebase, three builds (APP_VARIANT, set per profile in eas.json).
 *
 *   development  Expo Go / dev client. API through the Expo dev server's proxy.
 *   preview      Installable test build (APK, iOS ad hoc). Needs an https EXPO_PUBLIC_API_URL.
 *   production   App Store / Play Store build. Needs an https EXPO_PUBLIC_API_URL.
 *
 * Each variant has its own app id, so the three can sit side by side on a phone.
 * See DEPLOY.md for the release steps.
 */
import type { ConfigContext, ExpoConfig } from 'expo/config';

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

const CAMERA_PERMISSION =
  'Digger Helper uses the camera to read the catalog number, title or artist printed on a record sleeve.';

function variant(): Variant {
  const value = process.env.APP_VARIANT ?? 'development';
  if (value === 'development' || value === 'preview' || value === 'production') return value;
  throw new Error(`APP_VARIANT must be development, preview or production (got "${value}").`);
}

/** Installed builds have no Expo dev server to proxy the API: they need its address. */
function checkApiUrl(v: Variant): void {
  if (v === 'development') return;
  const url = process.env.EXPO_PUBLIC_API_URL?.trim() ?? '';
  if (!url) {
    throw new Error(
      `EXPO_PUBLIC_API_URL is not set for the ${v} build. Set it on EAS: ` +
        `eas env:create --environment ${v} --name EXPO_PUBLIC_API_URL --value https://your-backend/api/v1`,
    );
  }
  // Release builds refuse plain http (Android cleartext policy, iOS App Transport Security).
  if (!url.startsWith('https://')) {
    throw new Error(`EXPO_PUBLIC_API_URL must use https:// for ${v} builds (got "${url}").`);
  }
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const v = variant();
  checkApiUrl(v);
  const id = APP_ID + VARIANTS[v].idSuffix;

  return {
    ...config,
    name: VARIANTS[v].name,
    slug: 'digger-helper',
    scheme: 'diggerhelper',
    // Shown in the stores. Build numbers are kept by EAS (appVersionSource: remote).
    version: '1.0.0',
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
      blockedPermissions: ['android.permission.RECORD_AUDIO'],
    },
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
    ],
    extra: {
      appVariant: v,
      ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
    },
  };
};
