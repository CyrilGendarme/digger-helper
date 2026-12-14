import React from 'react';
import { ActivityIndicator, Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, type IconName } from '../../theme';
import useStyles from './styles';

/**
 * Kit button variants: `primary` = Accent.TButton (red fill), `secondary` = the
 * default bordered button, `danger` / `success` = the outlined variants, and
 * `ghost` = a borderless text action.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

interface Props {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const foreground = (variant: ButtonVariant): string => ({
  primary: colors.onAccent,
  secondary: colors.text,
  ghost: colors.textMuted,
  danger: colors.danger,
  success: colors.success,
})[variant];

const Button: React.FC<Props> = ({
  label, onPress, variant = 'primary', icon, loading = false, disabled = false, style,
}) => {
  const styles = useStyles();
  const inactive = disabled || loading;
  const fg = inactive && !loading
    ? (variant === 'primary' ? colors.textMuted : colors.textFaint)
    : foreground(variant);

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && styles[`${variant}Pressed`],
        inactive && !loading && (variant === 'primary' ? styles.primaryDisabled : styles.disabled),
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
          <Text style={[styles.label, { color: fg }]} numberOfLines={1}>{label}</Text>
        </>
      )}
    </Pressable>
  );
};

export default Button;
