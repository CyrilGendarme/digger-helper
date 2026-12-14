import React from 'react';
import { FlatList, Pressable, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppDispatch, RootState } from '../../store';
import { updatePreferences } from '../../store/preferences';
import { LANGUAGES, type Language } from '../../i18n';
import { colors } from '../../theme';
import useStyles from './styles';

/** Languages by their own name, alphabetically (the current one is marked). */
const ORDER = (Object.keys(LANGUAGES) as Language[])
  .sort((a, b) => LANGUAGES[a].name.localeCompare(LANGUAGES[b].name));

/** Picking a language applies it at once; the screens are redrawn in it. */
const LanguageScreen: React.FC = () => {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();
  const current = useSelector((state: RootState) => state.preferences.language);

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={{ paddingBottom: insets.bottom }}
      data={ORDER}
      keyExtractor={(code) => code}
      renderItem={({ item: code }) => {
        const selected = code === current;
        return (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => dispatch(updatePreferences({ language: code }))}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLanguage={code}
          >
            <Text style={[styles.name, selected && styles.nameSelected]}>{LANGUAGES[code].name}</Text>
            <Text style={styles.code}>{code}</Text>
            {selected && <Ionicons name="checkmark" size={20} color={colors.accentText} />}
          </Pressable>
        );
      }}
    />
  );
};

export default LanguageScreen;
