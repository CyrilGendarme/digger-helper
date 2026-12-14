import React, { forwardRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Image, Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors } from '../../theme';
import { t } from '../../i18n';
import useStyles from './styles';

/** What a ref to the search field gives you (focus, blur...). */
export type SearchInputHandle = ComponentRef<typeof TextInput>;

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  /** The scanned crop, shown at the left so the reading can be checked against it. */
  imageUri?: string | null;
  /** Shows a spinner in place of the search button (label being read). */
  busy?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  /** Screen-reader name of the field (default "Search"). */
  label?: string;
}

/** Kit-style search field: square, bordered, red focus border, red search button. */
const SearchBar = forwardRef<SearchInputHandle, Props>(
  ({ value, onChangeText, onSubmit, imageUri, busy = false, placeholder, autoFocus, label = t('search.label') }, ref) => {
    const styles = useStyles();
    const [focused, setFocused] = useState(false);

    return (
      <View style={[styles.container, focused && styles.containerFocused]}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.thumb} accessibilityLabel={t('search.scanned')} />
        ) : (
          <Ionicons name="search" size={18} color={colors.textMuted} style={styles.icon} />
        )}
        <TextInput
          ref={ref}
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus={autoFocus}
          selectTextOnFocus
          accessibilityLabel={label}
        />
        {value.length > 0 && !busy && (
          <Pressable
            onPress={() => onChangeText('')}
            hitSlop={8}
            style={styles.clear}
            accessibilityRole="button"
            accessibilityLabel={t('search.clear', { label: label.toLowerCase() })}
          >
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </Pressable>
        )}
        <Pressable
          onPress={onSubmit}
          disabled={busy}
          style={({ pressed }) => [styles.submit, pressed && styles.submitPressed]}
          accessibilityRole="button"
          accessibilityLabel={t('search.label')}
          accessibilityState={{ busy }}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.onAccent} />
          ) : (
            <Ionicons name="search" size={20} color={colors.onAccent} />
          )}
        </Pressable>
      </View>
    );
  },
);

SearchBar.displayName = 'SearchBar';

export default SearchBar;
