import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Button from '../../components/Button';
import { API_BASE_URL, buildApiUrl, fetchWithTimeout, isAbortError, startSession } from '../../services/api';
import { colors } from '../../theme';
import styles from './styles';

const PASSCODE_LENGTH = 10;
const PASSCODE_REGEX = /^[A-Za-z0-9]{10}$/;
const LOGIN_TIMEOUT_MS = 15_000;

const LoginScreen: React.FC = () => {
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);

  const submit = useCallback(async (passcode: string) => {
    if (!PASSCODE_REGEX.test(passcode)) {
      setError(`The passcode is ${PASSCODE_LENGTH} letters or numbers.`);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetchWithTimeout(
        buildApiUrl('/auth/login'),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode }),
        },
        LOGIN_TIMEOUT_MS,
      );

      if (!response.ok) {
        setError(response.status === 401
            ? 'Wrong passcode — try again.'
            : response.status === 502
              ? 'The server is up but the backend is not running.'
              : response.status === 404
                ? `No Digger Helper backend at ${API_BASE_URL} (404) — another program may be using its port.`
                : `Server error (${response.status}).`);
        setInput('');
        return;
      }

      const data = await response.json();
      await startSession(data.access_token);
    } catch (e: unknown) {
      setError(isAbortError(e)
        ? `The server at ${API_BASE_URL} is not answering. Check your connection.`
        : `Can't reach the server at ${API_BASE_URL}. Check your connection.`);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSubmit = useCallback(() => submit(input), [submit, input]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.inner}>
        <View style={styles.logo}>
          <Ionicons name="disc" size={44} color={colors.accent} />
        </View>
        <Text style={styles.title} accessibilityRole="header">Digger Helper</Text>
        <View style={styles.titleRule} />
        <Text style={styles.subtitle}>Scan a record. Hear it instantly.</Text>

        <View style={[styles.inputWrap, focused && styles.inputWrapFocused, error && styles.inputWrapError]}>
          <Ionicons name="lock-closed" size={18} color={colors.textMuted} />
          <TextInput
            style={[styles.input, input.length > 0 && styles.inputFilled]}
            value={input}
            onChangeText={(v) => {
              const passcode = v.replace(/[^A-Za-z0-9]/g, '').slice(0, PASSCODE_LENGTH);
              setError(null);
              setInput(passcode);
              // Unlock as soon as the passcode is complete: no button to press.
              if (passcode.length === PASSCODE_LENGTH && !loading) submit(passcode);
            }}
            secureTextEntry={!revealed}
            keyboardType="default"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={PASSCODE_LENGTH}
            placeholder="Passcode"
            placeholderTextColor={colors.textMuted}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoFocus
            onSubmitEditing={handleSubmit}
            returnKeyType="go"
            accessibilityLabel="Passcode input"
            editable={!loading}
          />
          <Pressable
            onPress={() => setRevealed((r) => !r)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide passcode' : 'Show passcode'}
          >
            <Ionicons name={revealed ? 'eye-off' : 'eye'} size={20} color={colors.textMuted} />
          </Pressable>
        </View>

        {/* One dot per character so progress is visible while the text is hidden */}
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: PASSCODE_LENGTH }, (_, i) => (
            <View key={i} style={[styles.dot, i < input.length && styles.dotFilled]} />
          ))}
        </View>

        <Text style={styles.errorText} accessibilityRole="alert">{error ?? ' '}</Text>

        <Button
          label="Unlock"
          icon="lock-open"
          onPress={handleSubmit}
          loading={loading}
          disabled={input.length < PASSCODE_LENGTH}
          style={styles.button}
        />
      </View>
    </KeyboardAvoidingView>
  );
};

export default LoginScreen;
