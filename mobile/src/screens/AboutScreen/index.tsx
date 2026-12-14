import React from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';

import Button from '../../components/Button';
import { moreAppsUrl, POPURI_URL } from '../../services/about';
import { t, type TextKey } from '../../i18n';
import { colors } from '../../theme';
import useStyles from './styles';

const YOUTUBE_TERMS = 'https://www.youtube.com/t/terms';
const GOOGLE_PRIVACY = 'https://policies.google.com/privacy';

const open = (url: string) => () => {
  Linking.openURL(url).catch(() => {});
};

const CREDITS: TextKey[] = ['about.discogs', 'about.youtube', 'about.mlkit', 'about.design', 'about.built'];

/** Credits, the notices the APIs ask for, and the developer's other apps. */
const AboutScreen: React.FC = () => {
  const styles = useStyles();
  const version = Constants.expoConfig?.version ?? '';

  const link = (label: string, url: string) => (
    <Pressable onPress={open(url)} accessibilityRole="link" hitSlop={6}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.brand}>
        <View style={styles.logo}>
          <Ionicons name="disc" size={36} color={colors.accent} />
        </View>
        <Text style={styles.title} accessibilityRole="header">Digger Helper</Text>
        {version ? <Text style={styles.version}>{t('about.version', { version })}</Text> : null}
        {link(t('launch.byline'), POPURI_URL)}
      </View>

      <Button label={t('about.moreApps')} icon="apps-outline" onPress={open(moreAppsUrl())} />

      <View style={styles.section}>
        <Text style={styles.heading}>{t('about.credits')}</Text>
        {CREDITS.map((key) => (
          <View key={key} style={styles.credit}>
            <Text style={styles.creditText}>{t(key)}</Text>
            {key === 'about.youtube' && (
              <View style={styles.links}>
                {link(t('about.youtubeTerms'), YOUTUBE_TERMS)}
                {link(t('about.googlePrivacy'), GOOGLE_PRIVACY)}
              </View>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

export default AboutScreen;
