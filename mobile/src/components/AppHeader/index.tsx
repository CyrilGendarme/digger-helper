import React from 'react';
import { I18nManager, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackHeaderProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme';
import { t } from '../../i18n';
import useStyles from './styles';

/**
 * Screen header modelled on the kit's AppShell: panel background, Staatliches
 * title, and the 2px brand-red underline.
 */
const AppHeader: React.FC<NativeStackHeaderProps> = ({ navigation, options, route, back }) => {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const title = typeof options.title === 'string' ? options.title : route.name;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.bar}>
        {back ? (
          <Pressable
            onPress={navigation.goBack}
            style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('header.back')}
          >
            <Ionicons
              name="chevron-back"
              size={22}
              color={colors.text}
              style={I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined}
            />
          </Pressable>
        ) : null}
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <View style={styles.underline} />
    </View>
  );
};

export default AppHeader;
