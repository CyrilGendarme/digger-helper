import React from 'react';
import { View, Text, Image, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { MediaLink } from '../../types/search';
import { colors, PLATFORM_META, tint } from '../../theme';
import { t } from '../../i18n';
import useStyles from './styles';

interface Props {
  item: MediaLink;
  onPress: () => void;
}

const LinkItem: React.FC<Props> = ({ item, onPress }) => {
  const styles = useStyles();
  const platform = PLATFORM_META[item.platform];
  // Search pages and Bandcamp open in the browser; YouTube / SoundCloud play in the app.
  const external = item.search || item.platform === 'bandcamp';

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('link.on', { title: item.title, platform: platform.label })}
    >
      {item.thumbnail ? (
        <Image source={{ uri: item.thumbnail }} style={styles.thumb} />
      ) : (
        <View style={[styles.thumb, styles.thumbPlaceholder, { backgroundColor: tint(platform.color, 0.12) }]}>
          <Ionicons name={platform.icon} size={24} color={platform.color} />
        </View>
      )}

      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
        <View style={styles.meta}>
          <Ionicons name={platform.icon} size={13} color={platform.color} />
          <Text style={styles.metaText} numberOfLines={1}>{item.channel || platform.label}</Text>
          {item.duration && <Text style={styles.duration}>{item.duration}</Text>}
          {item.price && (
            <View style={styles.price}>
              <Text style={styles.priceText}>{item.price}</Text>
            </View>
          )}
        </View>
      </View>

      <View style={[styles.action, !external && styles.actionPlay]}>
        <Ionicons
          name={external ? 'open-outline' : 'play'}
          size={external ? 16 : 15}
          color={external ? colors.text : colors.onAccent}
          style={external ? undefined : styles.playIcon}
        />
      </View>
    </Pressable>
  );
};

export default LinkItem;
