import * as RN from 'react-native';

jest.mock('expo-constants', () => ({ expoConfig: { extra: { appVariant: 'development' } } }));

describe('adUnits', () => {
  const load = () => {
    let mod!: typeof import('../src/services/ads');
    jest.isolateModules(() => {
      jest.doMock('@mps/mobile-ads', () => ({ testUnits: () => ({ banner: 'test-banner', interstitial: 'test-inter' }) }));
      mod = require('../src/services/ads');
    });
    return mod;
  };

  it('uses Google test units outside production', () => {
    const { adUnits } = load();
    expect(adUnits('development')).toEqual({ banner: 'test-banner', interstitial: 'test-inter' });
    expect(adUnits('preview')).toEqual({ banner: 'test-banner', interstitial: 'test-inter' });
  });

  it('uses the configured unit per platform in production, none when unset', () => {
    const saved = { ...process.env };
    process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID = 'ca-app-pub-1/android';
    process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS = '';
    try {
      const { adUnits } = load();
      expect(adUnits('production', 'android')).toEqual({ banner: 'ca-app-pub-1/android' });
      expect(adUnits('production', 'ios')).toEqual({ banner: undefined });
    } finally {
      process.env = saved;
    }
  });
});

describe('@mps/mobile-ads without its native module (Expo Go)', () => {
  const load = () => {
    let mod!: typeof import('@mps/mobile-ads');
    jest.isolateModules(() => {
      jest.spyOn(RN.TurboModuleRegistry, 'get').mockReturnValue(null);
      mod = jest.requireActual('@mps/mobile-ads');
    });
    return mod;
  };

  it('does nothing instead of crashing', async () => {
    const ads = load();
    expect(ads.adsAvailable()).toBe(false);
    expect(ads.testUnits()).toEqual({});
    await expect(ads.initAds()).resolves.toBe(false);
    await expect(ads.showPrivacyOptions()).resolves.toBeUndefined();
  });
});
