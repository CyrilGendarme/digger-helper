import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { colors } from '../../theme';
import useStyles from './styles';

export type StatusTone = 'normal' | 'busy' | 'success' | 'warning' | 'danger';

interface Props {
  message: string;
  tone?: StatusTone;
  /** Right-aligned dim text, like the kit's version label. */
  aside?: string;
  bottomInset?: number;
}

const toneColor = (tone: StatusTone): string => ({
  normal: colors.textMuted,
  busy: colors.textMuted,
  success: colors.success,
  warning: colors.warning,
  danger: colors.danger,
})[tone];

/** Compact status bar pinned to the bottom of a screen (the kit's AppShell status bar). */
const StatusStrip: React.FC<Props> = ({ message, tone = 'normal', aside, bottomInset = 0 }) => {
  const styles = useStyles();
  return (
  <View
    style={[styles.container, { paddingBottom: bottomInset }]}
    accessibilityRole="summary"
    accessibilityLiveRegion="polite"
  >
    <View style={styles.row}>
      {tone === 'busy' && <ActivityIndicator size="small" color={colors.accent} />}
      <Text style={[styles.message, { color: toneColor(tone) }]} numberOfLines={tone === 'danger' ? 2 : 1}>
        {message}
      </Text>
      {aside ? <Text style={styles.aside} numberOfLines={1}>{aside}</Text> : null}
    </View>
  </View>
  );
};

export default StatusStrip;
