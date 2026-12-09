import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppDispatch, RootState } from '../../store';
import { searchRecord } from '../../store/searchRecord';
import Button from '../../components/Button';
import RecordCard from '../../components/RecordCard';
import LinkItem from '../../components/LinkItem';
import SearchBar, { type SearchInputHandle } from '../../components/SearchBar';
import StatusStrip from '../../components/StatusStrip';
import { searchStatus } from '../../utils/searchStatus';
import { suggestionsFor } from '../../utils/suggestions';
import { DiscogsResult } from '../../types/record';
import { MediaLink } from '../../types/search';
import type { RootStackParamList } from '../../navigation/types';
import { colors, spacing, type IconName } from '../../theme';
import styles from './styles';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Info'>;
type InfoRoute = RouteProp<RootStackParamList, 'Info'>;

interface Section {
  key: string;
  title: string;
  icon: IconName;
  loading: boolean;
  loadingText: string;
  error: string | null;
  emptyText: string;
  data: (DiscogsResult | MediaLink)[];
}

/**
 * Results. Arrived at straight from the shutter: the label is read and searched
 * here, with the reading in an editable search box and the engine's other
 * readings as one-tap suggestions. Also the manual-search screen ("Type it").
 */
const InfoScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<InfoRoute>();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();
  const inputRef = useRef<SearchInputHandle>(null);

  const capture = useSelector((state: RootState) => state.capture);
  const {
    query, discogsLoading, discogsError, discogsResults, mediaLoading, mediaError, mediaLinks,
  } = useSelector((state: RootState) => state.record);

  const reading = capture.loading;
  const nothingRead = !!capture.imageUri && !reading && !capture.error && capture.blocks.length === 0;

  // The box shows the current query; editing it does not search until submitted.
  const [draft, setDraft] = useState(query);
  useEffect(() => setDraft(query), [query]);

  // Nothing to search yet (manual entry, or the label could not be read): type.
  useEffect(() => {
    if (!reading && !query && (nothingRead || capture.error)) inputRef.current?.focus();
  }, [reading, query, nothingRead, capture.error]);

  const search = useCallback((text: string) => {
    if (!text.trim()) return;
    Keyboard.dismiss();
    dispatch(searchRecord(text));
  }, [dispatch]);

  const handleLinkPress = (link: MediaLink) => {
    if (link.platform === 'bandcamp') {
      Linking.openURL(link.url);
      return;
    }
    navigation.navigate('Player', { url: link.url, title: link.title, platform: link.platform });
  };

  const suggestions = useMemo(
    () => suggestionsFor(capture.blocks.map((b) => b.text), query),
    [capture.blocks, query],
  );

  // ── Section list data ────────────────────────────────────────────────────
  const hasSearch = reading || !!query;
  const discogsPending = reading || discogsLoading;
  // The media search starts once Discogs has answered, so it is pending meanwhile.
  const mediaPending = discogsPending || mediaLoading;
  const sections = useMemo<Section[]>(() => (!hasSearch ? [] : [
    {
      key: 'discogs',
      title: 'Discogs',
      icon: 'disc',
      loading: discogsPending,
      loadingText: reading ? 'Reading the label…' : 'Looking up the release…',
      error: discogsError,
      emptyText: 'No matching release on Discogs.',
      data: discogsResults,
    },
    {
      key: 'media',
      title: 'Listen',
      icon: 'headset',
      loading: mediaPending,
      loadingText: 'Searching YouTube & SoundCloud…',
      error: mediaError,
      emptyText: 'Nothing found on YouTube or SoundCloud.',
      data: mediaLinks.filter((l) => l.platform !== 'bandcamp'),
    },
    {
      key: 'bandcamp',
      title: 'Buy on Bandcamp',
      icon: 'cart',
      loading: mediaPending,
      loadingText: 'Searching Bandcamp…',
      error: mediaError,
      emptyText: 'Not found on Bandcamp.',
      data: mediaLinks.filter((l) => l.platform === 'bandcamp'),
    },
  ]), [hasSearch, reading, discogsPending, discogsError, discogsResults, mediaPending, mediaError, mediaLinks]);

  const status = searchStatus({
    reading,
    readError: capture.error,
    nothingRead,
    query,
    discogsLoading,
    discogsError,
    discogsCount: discogsResults.length,
    mediaLoading,
    mediaError,
    mediaCount: mediaLinks.length,
  });

  return (
    <View style={styles.container}>
      <View style={styles.searchArea}>
        <SearchBar
          ref={inputRef}
          value={draft}
          onChangeText={setDraft}
          onSubmit={() => search(draft)}
          imageUri={capture.imageUri}
          busy={reading}
          placeholder={reading ? 'Reading the label…' : 'Catalog number, artist, title…'}
          autoFocus={params?.manual}
        />
        {suggestions.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.suggestions}
          >
            <Text style={styles.suggestionsLabel}>Also read as</Text>
            {suggestions.map((text) => (
              <Pressable
                key={text}
                onPress={() => search(text)}
                style={({ pressed }) => [styles.suggestion, pressed && styles.suggestionPressed]}
                accessibilityRole="button"
                accessibilityLabel={`Search ${text}`}
              >
                <Text style={styles.suggestionText}>{text}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      <SectionList<DiscogsResult | MediaLink, Section>
        style={styles.list}
        contentContainerStyle={[styles.content, { paddingBottom: spacing.xxl }]}
        sections={sections}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={(item, index) => {
          const { id, url } = item as { id?: number; url?: string };
          return `${id ?? url ?? index}`;
        }}
        stickySectionHeadersEnabled={false}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => search(query)}
            tintColor={colors.textMuted}
            colors={[colors.accent]}
            progressBackgroundColor={colors.surfaceRaised}
          />
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Ionicons name={section.icon} size={18} color={colors.accentText} />
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {!section.loading && section.data.length > 0 && (
              <View style={styles.countPill}>
                <Text style={styles.countText}>{section.data.length}</Text>
              </View>
            )}
            <View style={styles.sectionRule} />
          </View>
        )}
        renderSectionFooter={({ section }) => {
          if (section.loading) {
            return (
              <View style={styles.statusCard}>
                <ActivityIndicator size="small" color={colors.accent} />
                <Text style={styles.statusText}>{section.loadingText}</Text>
              </View>
            );
          }
          if (section.error) {
            return (
              <View style={[styles.statusCard, styles.errorCard]}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text style={styles.errorText} numberOfLines={4}>{section.error}</Text>
              </View>
            );
          }
          if (section.data.length === 0) {
            return (
              <View style={styles.statusCard}>
                <Ionicons name="search-outline" size={16} color={colors.textMuted} />
                <Text style={styles.statusText}>{section.emptyText}</Text>
              </View>
            );
          }
          return null;
        }}
        renderItem={({ item, section }) =>
          section.key === 'discogs' ? (
            <RecordCard result={item as DiscogsResult} />
          ) : (
            <LinkItem item={item as MediaLink} onPress={() => handleLinkPress(item as MediaLink)} />
          )
        }
        ListFooterComponent={
          <Button
            label="Scan another"
            icon="scan"
            variant={hasSearch ? 'secondary' : 'primary'}
            onPress={() => navigation.goBack()}
            style={styles.scanAgain}
          />
        }
      />
      <StatusStrip message={status.message} tone={status.tone} bottomInset={insets.bottom} />
    </View>
  );
};

export default InfoScreen;
