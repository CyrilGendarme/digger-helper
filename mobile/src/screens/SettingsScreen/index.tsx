import React, { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useDispatch } from 'react-redux';

import { adsAvailable, showPrivacyOptions } from '@mps/mobile-ads';

import Button from '../../components/Button';
import { onDeviceOcrAvailable } from '../../services/ocrApi';
import { getStoredKeys, saveKeys, usingDevDefault, type Keys } from '../../services/settings';
import { keysLoaded } from '../../store/slices/settingsSlice';
import type { RootStackParamList } from '../../navigation/types';
import { colors } from '../../theme';
import { t } from '../../i18n';
import useStyles from './styles';

const DISCOGS_DEVELOPERS = 'https://www.discogs.com/settings/developers';
const YOUTUBE_KEY_HELP = 'https://developers.google.com/youtube/v3/getting-started';

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  help: string;
  link: string;
  linkLabel: string;
  /** Nothing saved, but the developer's key from mobile/.env is in use. */
  devDefault?: boolean;
  /** Opens the key scanner. */
  onScan: () => void;
  /** Just scanned: shown in clear, with a note to check it. */
  scanned?: boolean;
}

const KeyField: React.FC<FieldProps> = ({ label, value, onChange, help, link, linkLabel, devDefault, onScan, scanned }) => {
  const styles = useStyles();
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (scanned) setRevealed(true);
  }, [scanned, value]);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, focused && styles.inputWrapFocused]}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          secureTextEntry={!revealed}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={t(devDefault ? 'settings.devKey' : 'settings.notSet')}
          placeholderTextColor={colors.textMuted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
        />
        <Pressable
          onPress={() => setRevealed((r) => !r)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t(revealed ? 'settings.hide' : 'settings.show', { label })}
        >
          <Ionicons name={revealed ? 'eye-off' : 'eye'} size={20} color={colors.textMuted} />
        </Pressable>
        <Pressable
          onPress={onScan}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('settings.scan', { label })}
        >
          <Ionicons name="scan-outline" size={20} color={colors.accentText} />
        </Pressable>
      </View>
      {scanned && <Text style={styles.scanned}>{t('settings.scanned')}</Text>}
      <Text style={styles.help}>{help}</Text>
      <Pressable onPress={() => Linking.openURL(link).catch(() => {})} accessibilityRole="link">
        <Text style={styles.link}>{linkLabel}</Text>
      </Pressable>
    </View>
  );
};

/** API keys, stored on this phone only. */
const SettingsScreen: React.FC = () => {
  const styles = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList, 'Settings'>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Settings'>>();
  const dispatch = useDispatch();
  const [keys, setKeys] = useState<Keys>(() => ({ ...getStoredKeys() }));
  const devDefault = usingDevDefault();
  const [saving, setSaving] = useState(false);
  const [scannedKind, setScannedKind] = useState<'discogs' | 'youtube' | null>(null);

  // Back from the key scanner: the key goes in its field, unsaved until Save.
  const scanned = params?.scanned;
  useEffect(() => {
    if (!scanned) return;
    setKeys((k) => (scanned.kind === 'discogs'
      ? { ...k, discogsToken: scanned.value }
      : { ...k, youtubeApiKey: scanned.value }));
    setScannedKind(scanned.kind);
  }, [scanned]);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      dispatch(keysLoaded(await saveKeys(keys)));
      navigation.goBack();
    } catch {
      setError(t('settings.saveFailed'));
    } finally {
      setSaving(false);
    }
  }, [dispatch, keys, navigation]);

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>{t('settings.intro')}</Text>

        <KeyField
          label={t('settings.discogs')}
          value={keys.discogsToken}
          onChange={(discogsToken) => setKeys((k) => ({ ...k, discogsToken }))}
          help={t('settings.discogsHelp')}
          link={DISCOGS_DEVELOPERS}
          linkLabel={t('settings.discogsLink')}
          devDefault={devDefault.discogsToken}
          onScan={() => navigation.navigate('ScanKey', { kind: 'discogs' })}
          scanned={scannedKind === 'discogs'}
        />

        <KeyField
          label={t('settings.youtube')}
          value={keys.youtubeApiKey}
          onChange={(youtubeApiKey) => setKeys((k) => ({ ...k, youtubeApiKey }))}
          help={t('settings.youtubeHelp')}
          link={YOUTUBE_KEY_HELP}
          linkLabel={t('settings.youtubeLink')}
          devDefault={devDefault.youtubeApiKey}
          onScan={() => navigation.navigate('ScanKey', { kind: 'youtube' })}
          scanned={scannedKind === 'youtube'}
        />

        {!onDeviceOcrAvailable() && (
          <Text style={styles.warning}>{t('settings.noOcr')}</Text>
        )}

        {adsAvailable() && (
          <Button
            label={t('settings.adPrivacy')}
            icon="shield-checkmark-outline"
            variant="ghost"
            onPress={() => showPrivacyOptions().catch(() => {})}
          />
        )}

        <Text style={styles.errorText} accessibilityRole="alert">{error ?? ' '}</Text>
        <Button label={t('settings.save')} icon="checkmark" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default SettingsScreen;
