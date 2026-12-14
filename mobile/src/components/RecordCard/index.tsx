import React, { useState } from 'react';
import { View, Text, Image, Pressable, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { DiscogsResult, PriceStats } from '../../types/record';
import { colors } from '../../theme';
import { t } from '../../i18n';
import useStyles from './styles';

interface Props {
  result: DiscogsResult;
  selected?: boolean;
  onSelect?: () => void;
}

function formatPrice(value: number, currency?: string): string {
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value);
    } catch {
      // Unknown currency code — fall through to the plain format.
    }
  }
  return `${currency ? `${currency} ` : ''}${value.toFixed(2)}`;
}

const PriceRow: React.FC<{ stats: PriceStats }> = ({ stats }) => {
  const styles = useStyles();
  return (
  <View style={styles.priceRow}>
    {stats.lowest != null && (
      <View>
        <Text style={styles.priceValue}>{formatPrice(stats.lowest, stats.currency)}</Text>
        <Text style={styles.priceCaption}>{t('record.lowest')}</Text>
      </View>
    )}
    {stats.num_for_sale != null && (
      <View style={styles.forSale}>
        <Ionicons name="pricetags-outline" size={13} color={colors.textMuted} />
        <Text style={styles.forSaleText}>{t('record.forSale', { n: stats.num_for_sale })}</Text>
      </View>
    )}
  </View>
  );
};

const RecordCard: React.FC<Props> = ({ result, selected = false, onSelect }) => {
  const styles = useStyles();
  const [expanded, setExpanded] = useState(false);
  const tags = [result.year, result.format].filter(Boolean) as string[];

  return (
    <View style={[styles.card, selected && onSelect && styles.cardSelected]}>
      <Pressable
        style={({ pressed }) => [styles.header, pressed && onSelect && styles.headerPressed]}
        onPress={onSelect}
        disabled={!onSelect}
        accessibilityRole={onSelect ? 'radio' : undefined}
        accessibilityState={onSelect ? { checked: selected } : undefined}
        accessibilityLabel={onSelect
          ? t(selected ? 'record.selected' : 'record.select', {
            name: `${result.artist ? `${result.artist} - ` : ''}${result.title}`,
          })
          : undefined}
      >
        {result.cover_image ? (
          <Image source={{ uri: result.cover_image }} style={styles.cover} />
        ) : (
          <View style={[styles.cover, styles.coverPlaceholder]}>
            <Ionicons name="disc-outline" size={34} color={colors.textMuted} />
          </View>
        )}

        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={2}>{result.title}</Text>
          {result.artist && (
            <Text style={styles.artist} numberOfLines={1}>{result.artist}</Text>
          )}
          {result.label && (
            <View style={styles.labelRow}>
              <Ionicons name="pricetag-outline" size={12} color={colors.textMuted} />
              <Text style={styles.label} numberOfLines={1}>{result.label}</Text>
            </View>
          )}
          {(tags.length > 0 || result.catno) && (
            <View style={styles.tags}>
              {result.catno && (
                <View style={[styles.tag, styles.tagCatno]}>
                  <Text style={styles.tagCatnoText}>{result.catno}</Text>
                </View>
              )}
              {tags.map((t) => (
                <View key={t} style={styles.tag}>
                  <Text style={styles.tagText}>{t}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
        {onSelect && (
          <Ionicons
            name={selected ? 'radio-button-on' : 'radio-button-off'}
            size={20}
            color={selected ? colors.accent : colors.textMuted}
            style={styles.selectionIcon}
          />
        )}
      </Pressable>

      {result.price_stats && <PriceRow stats={result.price_stats} />}

      {expanded && result.tracklist.length > 0 && (
        // Kit table: Staatliches heading row, alternating row shades.
        <View style={styles.tracklist}>
          <View style={styles.trackHead}>
            <Text style={[styles.trackHeadText, styles.trackPosCol]}>#</Text>
            <Text style={[styles.trackHeadText, styles.trackTitleCol]}>{t('record.trackTitle')}</Text>
            <Text style={[styles.trackHeadText, styles.trackTimeCol]}>{t('record.trackTime')}</Text>
          </View>
          {result.tracklist.map((t, i) => (
            <View key={i} style={[styles.trackRow, i % 2 === 1 && styles.trackRowAlt]}>
              <Text style={[styles.trackPos, styles.trackPosCol]}>{t.position ?? ''}</Text>
              <Text style={[styles.trackTitle, styles.trackTitleCol]} numberOfLines={1}>{t.title}</Text>
              <Text style={[styles.trackDuration, styles.trackTimeCol]}>{t.duration ?? ''}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        {result.tracklist.length > 0 ? (
          <Pressable
            style={styles.action}
            onPress={() => setExpanded((v) => !v)}
            hitSlop={6}
            accessibilityRole="button"
          >
            <Ionicons name={expanded ? 'chevron-up' : 'list'} size={16} color={colors.textMuted} />
            <Text style={styles.actionText}>
              {expanded ? t('record.hideTracklist') : t('record.tracklist', { n: result.tracklist.length })}
            </Text>
          </Pressable>
        ) : (
          <View />
        )}
        <Pressable
          style={styles.action}
          onPress={() => Linking.openURL(result.resource_url)}
          hitSlop={6}
          accessibilityRole="link"
        >
          <Text style={[styles.actionText, styles.actionTextAccent]}>{t('record.viewOnDiscogs')}</Text>
          <Ionicons name="open-outline" size={15} color={colors.accentText} />
        </Pressable>
      </View>
    </View>
  );
};

export default RecordCard;
