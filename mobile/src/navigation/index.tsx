import React, { useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useDispatch, useSelector } from 'react-redux';

import CaptureScreen from '../screens/CaptureScreen';
import InfoScreen from '../screens/InfoScreen';
import PlayerModal from '../screens/PlayerModal';
import SettingsScreen from '../screens/SettingsScreen';
import AboutScreen from '../screens/AboutScreen';
import LanguageScreen from '../screens/LanguageScreen';
import ScanKeyScreen from '../screens/ScanKeyScreen';
import LaunchScreen, { LAUNCH_MIN_MS } from '../screens/LaunchScreen';
import PrivacyConsentScreen from '../screens/PrivacyConsentScreen';
import AppHeader from '../components/AppHeader';
import type { RootStackParamList } from './types';
import type { RootState } from '../store';
import { initAds } from '@mps/mobile-ads';

import { loadKeys } from '../services/settings';
import { giveConsent, hasConsent } from '../services/privacyConsent';
import { applyPreferences, loadPreferences } from '../services/preferences';
import { keysLoaded } from '../store/slices/settingsSlice';
import { preferencesChanged } from '../store/slices/preferencesSlice';
import { appearanceKey } from '../store/preferences';
import { isRtl, t } from '../i18n';
import { setDirection } from '../services/direction';
import { colors, currentTheme } from '../theme';

function navTheme(): Theme {
  const base = currentTheme().mode === 'light' ? DefaultTheme : DarkTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.bg,
      card: colors.panel,
      text: colors.textBright,
      border: colors.border,
    },
  };
}

const AppStack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator: React.FC = () => {
  const restored = useSelector((state: RootState) => state.settings.restored);
  // A new theme or language remounts the screens, so every style and text is read again.
  const appearance = useSelector((state: RootState) => appearanceKey(state.preferences));
  const dispatch = useDispatch();

  const [launchShown, setLaunchShown] = useState(false);
  // Privacy consent, in the stores that require it before use (null: not read yet).
  const [consent, setConsent] = useState<boolean | null>(null);

  useEffect(() => {
    hasConsent().then(setConsent);
    // Preferences first: the screens are drawn in the saved theme and language.
    Promise.all([loadPreferences(), loadKeys()]).then(([preferences, keys]) => {
      applyPreferences(preferences);
      // Normally already right: set by the language change that restarted the app.
      setDirection(isRtl(preferences.language));
      dispatch(preferencesChanged(preferences));
      dispatch(keysLoaded(keys));
    });
    const timer = setTimeout(() => setLaunchShown(true), LAUNCH_MIN_MS);
    return () => clearTimeout(timer);
  }, [dispatch]);

  // After the launch screen and the privacy consent (where the store requires
  // it): the ad consent form (EU/UK) can show over the app. No SDK starts before.
  useEffect(() => {
    if (restored && launchShown && consent) void initAds();
  }, [restored, launchShown, consent]);

  // Launch screen first: it stays for LAUNCH_MIN_MS (a tap skips that) and
  // until the stored API keys, preferences and consent are read.
  if (!restored || !launchShown || consent === null) {
    return <LaunchScreen loading={launchShown} onSkip={() => setLaunchShown(true)} />;
  }

  if (!consent) {
    return (
      <PrivacyConsentScreen
        onAccept={() => {
          giveConsent().catch((e) => console.warn('[privacy] save', e));
          setConsent(true);
        }}
      />
    );
  }

  return (
    <NavigationContainer key={appearance} theme={navTheme()}>
      <AppStack.Navigator
        initialRouteName="Capture"
        screenOptions={{
          header: (props) => <AppHeader {...props} />,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <AppStack.Screen name="Capture" component={CaptureScreen} options={{ headerShown: false }} />
        <AppStack.Screen name="Info" component={InfoScreen} options={{ title: t('nav.results') }} />
        <AppStack.Screen name="Settings" component={SettingsScreen} options={{ title: t('nav.settings') }} />
        <AppStack.Screen name="About" component={AboutScreen} options={{ title: t('nav.about') }} />
        <AppStack.Screen name="ScanKey" component={ScanKeyScreen} options={{ headerShown: false }} />
        <AppStack.Screen name="Language" component={LanguageScreen} options={{ title: t('nav.language') }} />
        <AppStack.Screen
          name="Player"
          component={PlayerModal}
          options={{
            presentation: 'fullScreenModal',
            headerShown: false,
          }}
        />
      </AppStack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
