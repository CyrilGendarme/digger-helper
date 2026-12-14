import React, { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useDispatch } from 'react-redux';

import { adsAvailable, showPrivacyOptions } from '@mps/mobile-ads';

import Button from '../../components/Button';
import { onDeviceOcrAvailable } from '../../services/ocrApi';
import { getStoredKeys, saveKeys, usingDevDefault, type Keys } from '../../services/settings';
import { keysLoaded } from '../../store/slices/settingsSlice';
import { colors } from '../../theme';
import styles from './styles';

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
}

const KeyField: React.FC<FieldProps> = ({ label, value, onChange, help, link, linkLabel, devDefault }) => {
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);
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
          placeholder={devDefault ? 'Using the local development key' : 'Not set'}
          placeholderTextColor={colors.textMuted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
        />
        <Pressable
          onPress={() => setRevealed((r) => !r)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={revealed ? `Hide ${label}` : `Show ${label}`}
        >
          <Ionicons name={revealed ? 'eye-off' : 'eye'} size={20} color={colors.textMuted} />
        </Pressable>
      </View>
      <Text style={styles.help}>{help}</Text>
      <Pressable onPress={() => Linking.openURL(link).catch(() => {})} accessibilityRole="link">
        <Text style={styles.link}>{linkLabel}</Text>
      </Pressable>
    </View>
  );
};

/** API keys, stored on this phone only. */
const SettingsScreen: React.FC = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const [keys, setKeys] = useState<Keys>(() => ({ ...getStoredKeys() }));
  const devDefault = usingDevDefault();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      dispatch(keysLoaded(await saveKeys(keys)));
      navigation.goBack();
    } catch {
      setError('Could not save the keys on this phone. Try again.');
    } finally {
      setSaving(false);
    }
  }, [dispatch, keys, navigation]);

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>
          Everything runs on this phone. Keys are stored in its secure storage and sent only to the
          service they belong to.
        </Text>

        <KeyField
          label="Discogs token"
          value={keys.discogsToken}
          onChange={(discogsToken) => setKeys((k) => ({ ...k, discogsToken }))}
          help="Needed to look records up on Discogs. Free: generate a personal access token on Discogs."
          link={DISCOGS_DEVELOPERS}
          linkLabel="Get a Discogs token"
          devDefault={devDefault.discogsToken}
        />

        <KeyField
          label="YouTube API key (optional)"
          value={keys.youtubeApiKey}
          onChange={(youtubeApiKey) => setKeys((k) => ({ ...k, youtubeApiKey }))}
          help="With a key, YouTube results play in the app. Without one, you get a link to YouTube's search."
          link={YOUTUBE_KEY_HELP}
          linkLabel="How to get a YouTube Data API key"
          devDefault={devDefault.youtubeApiKey}
        />

        {!onDeviceOcrAvailable() && (
          <Text style={styles.warning}>
            This build cannot read text from photos (Expo Go). Install the app build to scan; typing works here.
          </Text>
        )}

        {adsAvailable() && (
          <Button
            label="Ad privacy choices"
            icon="shield-checkmark-outline"
            variant="ghost"
            onPress={() => showPrivacyOptions().catch(() => {})}
          />
        )}

        <Text style={styles.errorText} accessibilityRole="alert">{error ?? ' '}</Text>
        <Button label="Save" icon="checkmark" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default SettingsScreen;
