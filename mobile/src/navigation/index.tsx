import React, { useEffect, useState } from 'react';
import { DarkTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useDispatch, useSelector } from 'react-redux';

import CaptureScreen from '../screens/CaptureScreen';
import InfoScreen from '../screens/InfoScreen';
import PlayerModal from '../screens/PlayerModal';
import SettingsScreen from '../screens/SettingsScreen';
import LaunchScreen, { LAUNCH_MIN_MS } from '../screens/LaunchScreen';
import AppHeader from '../components/AppHeader';
import type { RootStackParamList } from './types';
import type { RootState } from '../store';
import { initAds } from '@mps/mobile-ads';

import { loadKeys } from '../services/settings';
import { keysLoaded } from '../store/slices/settingsSlice';
import { colors } from '../theme';

const navTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.bg,
    card: colors.panel,
    text: colors.textBright,
    border: colors.border,
  },
};

const AppStack = createNativeStackNavigator<RootStackParamList>();

const AppNavigator: React.FC = () => {
  const restored = useSelector((state: RootState) => state.settings.restored);
  const dispatch = useDispatch();

  const [launchShown, setLaunchShown] = useState(false);

  useEffect(() => {
    loadKeys().then((keys) => dispatch(keysLoaded(keys)));
    const timer = setTimeout(() => setLaunchShown(true), LAUNCH_MIN_MS);
    return () => clearTimeout(timer);
  }, [dispatch]);

  // After the launch screen: the ad consent form (EU/UK) can show over the app.
  useEffect(() => {
    if (restored && launchShown) void initAds();
  }, [restored, launchShown]);

  // Launch screen first: it stays for LAUNCH_MIN_MS (a tap skips that) and
  // until the stored API keys are read.
  if (!restored || !launchShown) {
    return <LaunchScreen loading={launchShown} onSkip={() => setLaunchShown(true)} />;
  }

  return (
    <NavigationContainer theme={navTheme}>
      <AppStack.Navigator
        initialRouteName="Capture"
        screenOptions={{
          header: (props) => <AppHeader {...props} />,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <AppStack.Screen name="Capture" component={CaptureScreen} options={{ headerShown: false }} />
        <AppStack.Screen name="Info" component={InfoScreen} options={{ title: 'Results' }} />
        <AppStack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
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
