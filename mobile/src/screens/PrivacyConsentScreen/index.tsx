import React, { useState } from 'react';
import { BackHandler, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Button from '../../components/Button';
import { t } from '../../i18n';
import { policyUrl } from '../../services/privacyConsent';
import useStyles from './styles';

type Props = {
  onAccept: () => void;
};

/**
 * Privacy notice at first launch, before anything else runs, for the stores
 * that require it (see services/privacyConsent.ts). "Disagree" explains why the
 * app cannot work without it and offers to leave; nothing is collected meanwhile.
 */
const PrivacyConsentScreen: React.FC<Props> = ({ onAccept }) => {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [declined, setDeclined] = useState(false);
  const url = policyUrl();

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}>
      <Text style={styles.title} accessibilityRole="header">
        {t(declined ? 'privacy.declinedTitle' : 'privacy.title')}
      </Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {declined ? (
          <Text style={styles.body}>{t('privacy.declinedBody')}</Text>
        ) : (
          <>
            <Text style={styles.body}>{t('privacy.intro')}</Text>
            <Text style={styles.item}>• {t('privacy.camera')}</Text>
            <Text style={styles.item}>• {t('privacy.searches')}</Text>
            <Text style={styles.item}>• {t('privacy.keys')}</Text>
            <Text style={styles.item}>• {t('privacy.sdks')}</Text>
            <Text style={styles.body}>{t('privacy.choice')}</Text>
            {url ? (
              <Pressable onPress={() => Linking.openURL(url).catch(() => {})} accessibilityRole="link" hitSlop={8}>
                <Text style={styles.link}>{t('privacy.policyLink')}</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>
      <View style={styles.actions}>
        {declined ? (
          <>
            <Button label={t('privacy.exit')} variant="ghost" onPress={() => BackHandler.exitApp()} style={styles.button} />
            <Button label={t('privacy.back')} onPress={() => setDeclined(false)} style={styles.button} />
          </>
        ) : (
          <>
            <Button label={t('privacy.disagree')} variant="ghost" onPress={() => setDeclined(true)} style={styles.button} />
            <Button label={t('privacy.agree')} onPress={onAccept} style={styles.button} />
          </>
        )}
      </View>
    </View>
  );
};

export default PrivacyConsentScreen;
