import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View, type LayoutRectangle } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Button from '../../components/Button';
import CameraOverlay from '../../components/CameraOverlay';
import { SCAN_FRAME } from '../../components/CameraOverlay/styles';
import { onDeviceOcrAvailable, readLines } from '../../services/ocrApi';
import { cropToOverlayFrame } from '../../utils/cropToOverlayFrame';
import { findKey } from '../../utils/apiKeys';
import type { RootStackParamList } from '../../navigation/types';
import { t } from '../../i18n';
import { colors, spacing } from '../../theme';
import useStyles from './styles';

type Nav = NativeStackNavigationProp<RootStackParamList, 'ScanKey'>;

/**
 * Reads an API key off a computer screen (text, with the shutter) or a QR
 * code (as soon as one is seen), then hands it back to Settings for checking.
 */
const ScanKeyScreen: React.FC = () => {
  const styles = useStyles();
  const navigation = useNavigation<Nav>();
  const { kind } = useRoute<RouteProp<RootStackParamList, 'ScanKey'>>().params;
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [layout, setLayout] = useState<LayoutRectangle | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(onDeviceOcrAvailable() ? null : t('scanKey.qrOnly'));
  const done = useRef(false);

  const finish = useCallback((value: string) => {
    if (done.current) return;
    done.current = true;
    navigation.navigate('Settings', { scanned: { kind, value } });
  }, [kind, navigation]);

  const onBarcode = useCallback(({ data }: BarcodeScanningResult) => {
    const key = findKey(kind, [data]);
    if (key) finish(key);
  }, [finish, kind]);

  const shoot = useCallback(async () => {
    if (!cameraRef.current || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9 });
      if (!photo?.uri) throw new Error(t('capture.noPhoto'));
      const uri = layout && photo.width && photo.height
        ? await cropToOverlayFrame({ uri: photo.uri, width: photo.width, height: photo.height }, layout, SCAN_FRAME)
        : photo.uri;
      const key = findKey(kind, await readLines(uri));
      if (key) finish(key);
      else setMessage(t('scanKey.notFound'));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : t('capture.photoFailed'));
    } finally {
      setBusy(false);
    }
  }, [busy, finish, kind, layout]);

  if (!permission?.granted) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.message}>{t('capture.cameraAskText')}</Text>
        <Button label={t('capture.allowCamera')} icon="camera-outline" onPress={requestPermission} />
        <Button label={t('header.back')} variant="ghost" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.camera} onLayout={(e) => setLayout(e.nativeEvent.layout)}>
        <CameraView
          ref={cameraRef}
          style={styles.preview}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={onBarcode}
        />
        <CameraOverlay
          title={t(kind === 'discogs' ? 'scanKey.discogs' : 'scanKey.youtube')}
          hint={t('scanKey.hint')}
          frame={SCAN_FRAME}
        />
        <Pressable
          style={[styles.close, { top: insets.top + spacing.sm }]}
          onPress={() => navigation.goBack()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('header.back')}
        >
          <Ionicons name="close" size={22} color={colors.onMedia} />
        </Pressable>
      </View>
      <View style={[styles.controls, { paddingBottom: insets.bottom + spacing.lg }]}>
        {message ? <Text style={styles.message} accessibilityRole="alert">{message}</Text> : null}
        {onDeviceOcrAvailable() && (
          <Pressable
            onPress={shoot}
            disabled={busy}
            style={({ pressed }) => [styles.shutter, pressed && styles.shutterPressed]}
            accessibilityRole="button"
            accessibilityLabel={t(kind === 'discogs' ? 'scanKey.discogs' : 'scanKey.youtube')}
          >
            <View style={styles.shutterInner}>
              {busy && <ActivityIndicator color={colors.onAccent} />}
            </View>
          </Pressable>
        )}
      </View>
    </View>
  );
};

export default ScanKeyScreen;
