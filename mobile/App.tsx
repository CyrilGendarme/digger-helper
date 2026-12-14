import React, { useEffect } from 'react';
import { Provider, useSelector } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { store, type RootState } from './src/store';
import { appearanceKey } from './src/store/preferences';
import AppNavigator from './src/navigation';
import UpdateBanner from './src/components/UpdateBanner';
import { FONT_ASSETS } from './src/theme';

// Keep the splash screen up until the kit fonts are ready, so text never
// flashes in the system font first.
SplashScreen.preventAutoHideAsync().catch(() => {});

/** Everything inside the store: the status bar and update banner follow the preferences. */
function Root() {
  const preferences = useSelector((state: RootState) => state.preferences);
  return (
    <>
      <StatusBar style={preferences.theme === 'light' ? 'dark' : 'light'} />
      <AppNavigator />
      <UpdateBanner key={appearanceKey(preferences)} />
    </>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS);
  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  // On a font error, carry on with system fonts rather than staying stuck.
  if (!ready) {
    return null;
  }

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <Root />
      </SafeAreaProvider>
    </Provider>
  );
}
