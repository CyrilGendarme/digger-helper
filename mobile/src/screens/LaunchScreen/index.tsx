import React from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../../theme';
import { t } from '../../i18n';
import useStyles from './styles';

import { POPURI_URL } from '../../services/about';

export { POPURI_URL };

/** How long the launch screen stays up at least, before the app moves on. */
export const LAUNCH_MIN_MS = 1500;

type Props = {
  /** Still waiting on the stored session after the minimum time: show a spinner. */
  loading?: boolean;
  /** Tap anywhere (outside the link) to skip ahead. */
  onSkip?: () => void;
};

/**
 * First screen at launch: the app name with "by popuri" under it. Shown by the
 * navigator while the stored session is restored, for at least LAUNCH_MIN_MS.
 */
const LaunchScreen: React.FC<Props> = ({ loading = false, onSkip }) => {
  const styles = useStyles();
  return (
  <Pressable style={styles.container} onPress={onSkip} accessible={false}>
    <View style={styles.logo}>
      <Ionicons name="disc" size={44} color={colors.accent} />
    </View>
    <Text style={styles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
      Digger Helper
    </Text>
    <View style={styles.titleRule} />
    <Pressable
      onPress={() => Linking.openURL(POPURI_URL).catch(() => {})}
      hitSlop={12}
      accessibilityRole="link"
      accessibilityLabel={t('launch.bylineLabel')}
    >
      {({ pressed }) => (
        <Text style={[styles.byline, pressed && styles.bylinePressed]}>{t('launch.byline')}</Text>
      )}
    </Pressable>
    <View style={styles.spinner}>
      {loading ? <ActivityIndicator color={colors.accent} /> : null}
    </View>
  </Pressable>
  );
};

export default LaunchScreen;
