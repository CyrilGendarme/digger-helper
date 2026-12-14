import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Button from '../Button';
import {
  applyOtaUpdate,
  checkForUpdates,
  startStoreUpdate,
  type PendingUpdate,
} from '../../services/appUpdates';
import styles from './styles';

/** At most one check per this interval, however often the app comes back to the front. */
export const CHECK_INTERVAL_MS = 30 * 60 * 1000;

const COPY: Record<Exclude<PendingUpdate, null>, { message: string; action: string }> = {
  ota: { message: 'An update is ready.', action: 'Restart' },
  store: { message: 'A new version is in the store.', action: 'Update' },
};

/**
 * Proposes a new version of the app: checks at launch and when the app comes
 * back to the front. "Later" hides it until the next check finds something.
 */
const UpdateBanner: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [pending, setPending] = useState<PendingUpdate>(null);
  const [busy, setBusy] = useState(false);
  const lastCheck = useRef(0);

  const check = useCallback(async () => {
    const now = Date.now();
    if (now - lastCheck.current < CHECK_INTERVAL_MS) return;
    lastCheck.current = now;
    const found = await checkForUpdates();
    if (found) setPending(found);
  }, []);

  useEffect(() => {
    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => sub.remove();
  }, [check]);

  if (!pending) return null;

  const apply = async () => {
    setBusy(true);
    try {
      if (pending === 'ota') await applyOtaUpdate();
      else await startStoreUpdate();
      setPending(null);
    } catch (e) {
      console.warn('[updates] apply', e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.container, { top: insets.top + 8 }]} accessibilityLiveRegion="polite">
      <Text style={styles.message}>{COPY[pending].message}</Text>
      <View style={styles.actions}>
        <Button label="Later" variant="ghost" onPress={() => setPending(null)} style={styles.button} />
        <Button label={COPY[pending].action} loading={busy} onPress={apply} style={styles.button} />
      </View>
    </View>
  );
};

export default UpdateBanner;
