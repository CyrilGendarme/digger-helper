import React, { useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  Linking,
  type LayoutRectangle,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdBanner } from '@mps/mobile-ads';

import Button from '../../components/Button';
import CameraOverlay from '../../components/CameraOverlay';
import QuickSettings from '../../components/QuickSettings';
import { FRAMES } from '../../components/CameraOverlay/styles';
import type { AppDispatch, RootState } from '../../store';
import { scanAndSearch, scanArtistAndSearch, scanTitle, startManualSearch } from '../../store/scan';
import { setMode, type ScanMode } from '../../store/slices/captureSlice';
import type { RootStackParamList } from '../../navigation/types';
import { cropToOverlayFrame } from '../../utils/cropToOverlayFrame';
import { adUnits } from '../../services/ads';
import { colors, spacing } from '../../theme';
import { t, type TextKey } from '../../i18n';
import useStyles from './styles';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Capture'>;

const MODES: { mode: ScanMode; label: TextKey }[] = [
  { mode: 'catno', label: 'mode.catno' },
  { mode: 'titleArtist', label: 'mode.titleArtist' },
];

/** What the overlay asks for at each step. */
function promptFor(step: 'catno' | 'title' | 'artist'): React.ComponentProps<typeof CameraOverlay> {
  switch (step) {
    case 'catno':
      return { title: t('prompt.catno'), hint: t('prompt.hint'), frame: FRAMES.catno };
    case 'title':
      return { title: t('prompt.title'), hint: t('prompt.hint'), frame: FRAMES.text, step: t('prompt.step', { n: 1 }) };
    case 'artist':
      return { title: t('prompt.artist'), hint: t('prompt.artistHint'), frame: FRAMES.text, step: t('prompt.step', { n: 2 }) };
  }
}

const CaptureScreen: React.FC = () => {
  const styles = useStyles();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [capturing, setCapturing] = useState(false);
  const [torch, setTorch] = useState(false);
  const [previewLayout, setPreviewLayout] = useState<LayoutRectangle | null>(null);
  const [error, setError] = useState<string | null>(null);
  // titleArtist mode: which of the two shots is next.
  const [step, setStep] = useState<'title' | 'artist'>('title');
  const mode = useSelector((state: RootState) => state.capture.mode);
  const discogsConfigured = useSelector((state: RootState) => state.settings.discogsConfigured);
  const dispatch = useDispatch<AppDispatch>();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const busy = capturing;
  const prompt = promptFor(mode === 'catno' ? 'catno' : step);

  // Back from the results: a title + artist scan starts again at the title.
  useFocusEffect(useCallback(() => setStep('title'), []));

  // ── All callbacks MUST be declared before any early return (Rules of Hooks) ──

  const handleCapture = useCallback(async () => {
    if (!cameraRef.current || capturing) return;
    setCapturing(true);
    setError(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        // No skipProcessing: on Android it returns the raw sensor image (often
        // landscape, rotation only in EXIF) with sensor dimensions, so the crop
        // below would land on the wrong region, sideways.
      });
      if (!photo?.uri) throw new Error(t('capture.noPhoto'));

      const finalUri =
        previewLayout && photo.width && photo.height
          ? await cropToOverlayFrame(
              { uri: photo.uri, width: photo.width, height: photo.height },
              previewLayout,
              prompt.frame,
            )
          : photo.uri;

      if (mode === 'catno') {
        // Straight to the results: the label is read and searched there.
        dispatch(scanAndSearch(finalUri));
        navigation.navigate('Info');
      } else if (step === 'title') {
        // The title is read in the background while the artist name is framed.
        dispatch(scanTitle(finalUri));
        setStep('artist');
      } else {
        dispatch(scanArtistAndSearch(finalUri));
        navigation.navigate('Info');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t('capture.photoFailed'));
    } finally {
      setCapturing(false);
    }
  }, [capturing, dispatch, navigation, previewLayout, prompt.frame, mode, step]);

  const handleManual = useCallback(() => {
    dispatch(startManualSearch());
    navigation.navigate('Info', { manual: true });
  }, [dispatch, navigation]);

  // Second shot skipped: search with the title alone.
  const handleSkipArtist = useCallback(() => {
    dispatch(scanArtistAndSearch(null));
    navigation.navigate('Info');
  }, [dispatch, navigation]);

  const handleMode = useCallback((next: ScanMode) => {
    setStep('title');
    setError(null);
    dispatch(setMode(next));
  }, [dispatch]);

  const handleOpenSettings = useCallback(() => {
    // On iOS: opens the app's Settings page so the user can re-enable camera.
    // On Android: opens the app's permission settings.
    Linking.openSettings();
  }, []);

  // ── Permission gate (after all hooks) ─────────────────────

  // Still loading permission status
  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (!permission.granted) {
    // canAskAgain=false: permanently denied (iOS "Don't Allow", or revoked in
    // Android settings) — the system prompt can no longer be shown.
    const blocked = !permission.canAskAgain;
    return (
      <View style={[styles.center, { paddingBottom: insets.bottom + spacing.xl }]}>
        <View style={styles.permissionIcon}>
          <Ionicons name="camera" size={34} color={colors.accent} />
        </View>
        <Text style={styles.permissionTitle}>
          {t(blocked ? 'capture.cameraOff' : 'capture.cameraAsk')}
        </Text>
        <Text style={styles.permissionText}>
          {t(blocked ? 'capture.cameraOffText' : 'capture.cameraAskText')}
        </Text>
        <View style={styles.permissionActions}>
          <Button
            label={t(blocked ? 'capture.openSettings' : 'capture.allowCamera')}
            icon={blocked ? 'settings-outline' : 'camera-outline'}
            onPress={blocked ? handleOpenSettings : requestPermission}
          />
          <Button label={t('capture.manual')} variant="ghost" onPress={handleManual} />
        </View>
      </View>
    );
  }

  // ── Camera ready ───────────────────────────────────────────
  return (
    <View style={styles.container}>
      {/* CameraView renders no children (expo-camera SDK 52+): the frame is a
          sibling layered on top. The wrapper's layout is the preview's, which
          cropToOverlayFrame uses to crop the photo to the frame. */}
      <View style={styles.camera} onLayout={(e) => setPreviewLayout(e.nativeEvent.layout)}>
        <CameraView
          ref={cameraRef}
          style={styles.preview}
          facing="back"
          enableTorch={torch}
        />
        <CameraOverlay title={prompt.title} hint={prompt.hint} frame={prompt.frame} step={prompt.step} />
        <Pressable
          style={[styles.settingsButton, { top: insets.top + spacing.sm }]}
          onPress={() => navigation.navigate('Settings')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('nav.settings')}
        >
          <Ionicons name="settings-outline" size={22} color={colors.onMedia} />
          {!discogsConfigured && <View style={styles.settingsBadge} />}
        </Pressable>
        <QuickSettings
          style={styles.quickSettings}
          onLanguage={() => navigation.navigate('Language')}
          onAbout={() => navigation.navigate('About')}
        />
      </View>

      {/* Below the camera, not over it: the preview (and so the crop) stays clear. */}
      <AdBanner unitId={adUnits().banner} />

      <View style={[styles.controls, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.modeSwitch} accessibilityRole="tablist">
          {MODES.map(({ mode: m, label }) => {
            const active = m === mode;
            return (
              <Pressable
                key={m}
                onPress={() => handleMode(m)}
                style={[styles.modeOption, active && styles.modeOptionActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.modeLabel, active && styles.modeLabelActive]}>{t(label)}</Text>
              </Pressable>
            );
          })}
        </View>

        {error && (
          <View style={styles.errorCard}>
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <Text style={styles.errorText} numberOfLines={3}>{error}</Text>
          </View>
        )}

        <View style={styles.controlRow}>
          {mode === 'titleArtist' && step === 'artist' ? (
            <Pressable
              style={styles.sideAction}
              onPress={handleSkipArtist}
              accessibilityRole="button"
              accessibilityLabel={t('capture.skipLabel')}
            >
              <View style={styles.sideIcon}>
                <Ionicons name="play-skip-forward-outline" size={22} color={colors.text} />
              </View>
              <Text style={styles.sideLabel}>{t('capture.skip')}</Text>
            </Pressable>
          ) : (
            <Pressable
              style={styles.sideAction}
              onPress={handleManual}
              accessibilityRole="button"
              accessibilityLabel={t('capture.manual')}
            >
              <View style={styles.sideIcon}>
                <Ionicons name="create-outline" size={22} color={colors.text} />
              </View>
              <Text style={styles.sideLabel}>{t('capture.typeIt')}</Text>
            </Pressable>
          )}

          <Pressable
            onPress={handleCapture}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={prompt.title}
            style={({ pressed }) => [styles.shutter, pressed && styles.shutterPressed]}
          >
            <View style={[styles.shutterInner, busy && styles.shutterInnerBusy]}>
              {busy && <ActivityIndicator color={colors.onAccent} />}
            </View>
          </Pressable>

          <Pressable
            style={styles.sideAction}
            onPress={() => setTorch((on) => !on)}
            accessibilityRole="switch"
            accessibilityState={{ checked: torch }}
            accessibilityLabel={t('capture.torch')}
          >
            <View style={[styles.sideIcon, torch && styles.sideIconActive]}>
              <Ionicons name={torch ? 'flash' : 'flash-outline'} size={22} color={torch ? colors.onAccent : colors.text} />
            </View>
            <Text style={styles.sideLabel}>{t('capture.torch')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

export default CaptureScreen;
