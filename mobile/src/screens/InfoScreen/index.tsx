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
import { searchRecord, searchTitleArtist, selectDiscogsResult } from '../../store/searchRecord';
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
import { t } from '../../i18n';
import useStyles from './styles';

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
 *
 * In title + artist mode the search has two fields, each with its own scan,
 * and a record that is not on Discogs is looked up on YouTube only.
 */
const InfoScreen: React.FC = () => {
  const styles = useStyles();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<InfoRoute>();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();
  const inputRef = useRef<SearchInputHandle>(null);

  const capture = useSelector((state: RootState) => state.capture);
  const {
    query, title, artist, youtubeOnly, selectedDiscogsId,
    discogsLoading, discogsError, discogsResults, mediaLoading, mediaError, mediaLinks,
  } = useSelector((state: RootState) => state.record);
  const titleArtist = capture.mode === 'titleArtist';

  const reading = capture.loading || capture.artist.loading;
  const readError = capture.error ?? (titleArtist ? capture.artist.error : null);
  const nothingRead = !!capture.imageUri && !reading && !readError
    && capture.blocks.length === 0 && capture.artist.blocks.length === 0;

  // The boxes show what was searched; editing them does not search until submitted.
  const [draft, setDraft] = useState(query);
  const [titleDraft, setTitleDraft] = useState(title);
  const [artistDraft, setArtistDraft] = useState(artist);
  useEffect(() => setDraft(query), [query]);
  useEffect(() => setTitleDraft(title), [title]);
  useEffect(() => setArtistDraft(artist), [artist]);

  // Nothing to search yet (manual entry, or the label could not be read): type.
  useEffect(() => {
    if (!reading && !query && (nothingRead || readError)) inputRef.current?.focus();
  }, [reading, query, nothingRead, readError]);

  const search = useCallback((text: string) => {
    if (!text.trim()) return;
    Keyboard.dismiss();
    dispatch(searchRecord(text));
  }, [dispatch]);

  const searchBoth = useCallback((t: string, a: string) => {
    if (!t.trim() && !a.trim()) return;
    Keyboard.dismiss();
    dispatch(searchTitleArtist(t, a));
  }, [dispatch]);

  const handleLinkPress = (link: MediaLink) => {
    if (link.search || link.platform === 'bandcamp') {
      Linking.openURL(link.url);
      return;
    }
    navigation.navigate('Player', { url: link.url, title: link.title, platform: link.platform });
  };

  // One-tap alternatives: other readings of each scan.
  const suggestionRows = useMemo(() => {
    const read = (blocks: { text: string }[]) => blocks.map((b) => b.text);
    if (!titleArtist) {
      return [{ key: 'query', label: t('info.alsoReadAs'), items: suggestionsFor(read(capture.blocks), query), pick: search }];
    }
    return [
      {
        key: 'title',
        label: t('info.titleAlso'),
        items: suggestionsFor(read(capture.blocks), title, 2),
        pick: (text: string) => searchBoth(text, artistDraft),
      },
      {
        key: 'artist',
        label: t('info.artistAlso'),
        items: suggestionsFor(read(capture.artist.blocks), artist, 2),
        pick: (text: string) => searchBoth(titleDraft, text),
      },
    ];
  }, [titleArtist, capture.blocks, capture.artist.blocks, query, title, artist, titleDraft, artistDraft, search, searchBoth]);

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
      loadingText: t(reading ? (titleArtist ? 'info.readingSleeve' : 'info.readingLabel') : 'info.lookingUp'),
      error: discogsError,
      emptyText: t('info.noDiscogs'),
      data: discogsResults,
    },
    // Not on Discogs (title + artist): YouTube was searched alone.
    ...(youtubeOnly ? [{
      key: 'media',
      title: 'YouTube',
      icon: 'logo-youtube',
      loading: mediaPending,
      loadingText: t('info.searchingYoutube'),
      error: mediaError,
      emptyText: t('info.noYoutube'),
      data: mediaLinks,
    }] satisfies Section[] : [{
      key: 'media',
      title: t('info.listen'),
      icon: 'headset',
      loading: mediaPending,
      loadingText: t('info.searchingMedia'),
      error: mediaError,
      emptyText: t('info.noMedia'),
      data: mediaLinks.filter((l) => l.platform !== 'bandcamp'),
    },
    {
      key: 'bandcamp',
      title: t('info.buyBandcamp'),
      icon: 'cart',
      loading: mediaPending,
      loadingText: t('info.searchingBandcamp'),
      error: mediaError,
      emptyText: t('info.noBandcamp'),
      data: mediaLinks.filter((l) => l.platform === 'bandcamp'),
    }] satisfies Section[]),
  ]), [hasSearch, reading, titleArtist, youtubeOnly, discogsPending, discogsError, discogsResults, mediaPending, mediaError, mediaLinks]);

  const status = searchStatus({
    reading,
    readError,
    nothingRead,
    query,
    titleArtist,
    youtubeOnly,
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
        {titleArtist ? (
          <>
            <SearchBar
              ref={inputRef}
              value={titleDraft}
              onChangeText={setTitleDraft}
              onSubmit={() => searchBoth(titleDraft, artistDraft)}
              imageUri={capture.imageUri}
              busy={capture.loading}
              placeholder={t(capture.loading ? 'info.readingTitle' : 'info.albumTitle')}
              autoFocus={params?.manual}
              label={t('info.albumTitle')}
            />
            <SearchBar
              value={artistDraft}
              onChangeText={setArtistDraft}
              onSubmit={() => searchBoth(titleDraft, artistDraft)}
              imageUri={capture.artist.imageUri}
              busy={capture.artist.loading}
              placeholder={t(capture.artist.loading ? 'info.readingArtist' : 'info.artist')}
              label={t('info.artist')}
            />
          </>
        ) : (
          <SearchBar
            ref={inputRef}
            value={draft}
            onChangeText={setDraft}
            onSubmit={() => search(draft)}
            imageUri={capture.imageUri}
            busy={reading}
            placeholder={t(reading ? 'info.readingLabel' : 'info.queryPlaceholder')}
            autoFocus={params?.manual}
          />
        )}
        {suggestionRows.filter((row) => row.items.length > 0).map((row) => (
          <ScrollView
            key={row.key}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.suggestions}
          >
            <Text style={styles.suggestionsLabel}>{row.label}</Text>
            {row.items.map((text) => (
              <Pressable
                key={text}
                onPress={() => row.pick(text)}
                style={({ pressed }) => [styles.suggestion, pressed && styles.suggestionPressed]}
                accessibilityRole="button"
                accessibilityLabel={t('info.searchFor', { text })}
              >
                <Text style={styles.suggestionText}>{text}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ))}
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
            onRefresh={() => (titleArtist ? searchBoth(title, artist) : search(query))}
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
        renderItem={({ item, section }) => {
          if (section.key === 'discogs') {
            const result = item as DiscogsResult;
            return (
              <RecordCard
                result={result}
                selected={discogsResults.length > 1 && selectedDiscogsId === result.id}
                onSelect={discogsResults.length > 1
                  ? () => dispatch(selectDiscogsResult(result.id))
                  : undefined}
              />
            );
          }
          const link = item as MediaLink;
          return <LinkItem item={link} onPress={() => handleLinkPress(link)} />;
        }}
        ListFooterComponent={
          <Button
            label={t('info.scanAnother')}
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
