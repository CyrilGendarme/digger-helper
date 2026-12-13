import React, { useEffect, useState } from 'react';
import { DarkTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSelector } from 'react-redux';

import CaptureScreen from '../screens/CaptureScreen';
import InfoScreen from '../screens/InfoScreen';
import PlayerModal from '../screens/PlayerModal';
import LoginScreen from '../screens/LoginScreen';
import LaunchScreen, { LAUNCH_MIN_MS } from '../screens/LaunchScreen';
import AppHeader from '../components/AppHeader';
import type { RootStackParamList, AuthStackParamList } from './types';
import type { RootState } from '../store';
import { restoreSession } from '../services/api';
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
const AuthStack = createNativeStackNavigator<AuthStackParamList>();

const AppNavigator: React.FC = () => {
  const { isAuthenticated, restored } = useSelector((state: RootState) => state.auth);

  const [launchShown, setLaunchShown] = useState(false);

  useEffect(() => {
    restoreSession();
    const timer = setTimeout(() => setLaunchShown(true), LAUNCH_MIN_MS);
    return () => clearTimeout(timer);
  }, []);

  // Launch screen first: it stays for LAUNCH_MIN_MS (a tap skips that) and
  // until the stored session is checked, so the passcode screen never flashes.
  if (!restored || !launchShown) {
    return <LaunchScreen loading={launchShown} onSkip={() => setLaunchShown(true)} />;
  }

  return (
    <NavigationContainer theme={navTheme}>
      {isAuthenticated ? (
        <AppStack.Navigator
          initialRouteName="Capture"
          screenOptions={{
            header: (props) => <AppHeader {...props} />,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <AppStack.Screen name="Capture" component={CaptureScreen} options={{ headerShown: false }} />
          <AppStack.Screen name="Info" component={InfoScreen} options={{ title: 'Results' }} />
          <AppStack.Screen
            name="Player"
            component={PlayerModal}
            options={{
              presentation: 'fullScreenModal',
              headerShown: false,
            }}
          />
        </AppStack.Navigator>
      ) : (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login" component={LoginScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
};

export default AppNavigator;
