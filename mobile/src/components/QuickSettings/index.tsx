import React from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';

import type { AppDispatch, RootState } from '../../store';
import { updatePreferences } from '../../store/preferences';
import { LANGUAGES, t } from '../../i18n';
import { colors, type IconName } from '../../theme';
import useStyles from './styles';

interface Props {
  onLanguage: () => void;
  onAbout: () => void;
  style?: StyleProp<ViewStyle>;
}

/** One-tap display settings over the camera: language, day / night, contrast, credits. */
const QuickSettings: React.FC<Props> = ({ onLanguage, onAbout, style }) => {
  const styles = useStyles();
  const dispatch = useDispatch<AppDispatch>();
  const { theme, contrast, language } = useSelector((state: RootState) => state.preferences);
  const highContrast = contrast === 'high';

  const icon = (name: IconName, active = false) => (
    <Ionicons name={name} size={20} color={active ? colors.onAccent : colors.onMedia} />
  );

  return (
    <View style={[styles.row, style]}>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={onLanguage}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={t('quick.language', { name: LANGUAGES[language].name })}
      >
        <Text style={styles.language}>{language.split('-')[0].toUpperCase()}</Text>
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={() => dispatch(updatePreferences({ theme: theme === 'dark' ? 'light' : 'dark' }))}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={t(theme === 'dark' ? 'quick.toDay' : 'quick.toNight')}
      >
        {icon(theme === 'dark' ? 'sunny-outline' : 'moon-outline')}
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.button, highContrast && styles.active, pressed && styles.pressed]}
        onPress={() => dispatch(updatePreferences({ contrast: highContrast ? 'normal' : 'high' }))}
        hitSlop={4}
        accessibilityRole="switch"
        accessibilityState={{ checked: highContrast }}
        accessibilityLabel={t('quick.contrast')}
      >
        {icon('contrast-outline', highContrast)}
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={onAbout}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={t('quick.about')}
      >
        {icon('information-circle-outline')}
      </Pressable>
    </View>
  );
};

export default QuickSettings;
