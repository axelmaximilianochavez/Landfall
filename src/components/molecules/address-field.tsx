import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { usePlaceSearch } from '@/api/places/places';
import type { Suggestion } from '@/api/places/places-types';
import { Input } from '@/components/atoms/input';
import { Skeleton, TextBone } from '@/components/atoms/skeleton';
import { Text } from '@/components/atoms/text';
import { Field } from '@/components/molecules/field';
import { Divided } from '@/components/molecules/list-card';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useT } from '@/lib/i18n';
import type { PickedPlace } from '@/lib/pin';

/** Long enough that a burst of typing is one request, short enough to feel live. */
const DEBOUNCE_MS = 450;
/** Two letters match half the planet; not worth a billed request. */
const MIN_CHARS = 3;

/**
 * Address input with Google autocomplete underneath.
 *
 * It searches only while you are in this field, and not for the address already picked.
 * Without an answer it is a plain text field, so the form still works.
 */
export function AddressField({
  label,
  value,
  onChangeText,
  picked,
  onPick,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** The place the current text came from, or null when it was typed by hand. */
  picked: PickedPlace | null;
  onPick: (place: PickedPlace | null) => void;
  placeholder?: string;
}) {
  const t = useT();
  const [focused, setFocused] = useState(false);
  const isPicked = !!picked && picked.address === value;
  const query = useDebouncedValue(value, DEBOUNCE_MS).trim();
  const { suggestions, searching, failed, finding, pick, clearProblem } = usePlaceSearch(
    query,
    focused && !isPicked && query.length >= MIN_CHARS
  );

  const choose = (suggestion: Suggestion) => {
    Keyboard.dismiss();
    pick(suggestion, (place) => {
      onChangeText(place.address);
      onPick(place);
    });
  };

  return (
    <Field label={label}>
      <Input
        value={value}
        onChangeText={(text) => {
          onChangeText(text);
          clearProblem();
          // Editing a picked address makes it hand-typed again: the pin no
          // longer matches what the field says.
          if (picked) onPick(null);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        autoCorrect={false}
      />

      {finding ? <Text variant="caption">{t('Finding it on the map…')}</Text> : null}
      {!finding && isPicked ? (
        <Text variant="caption" className="text-settled-strong">
          {t('✓ Pinned on the map')}
        </Text>
      ) : null}
      {failed ? (
        <Text variant="error">
          {t('Address search is unavailable right now. You can still type it in.')}
        </Text>
      ) : null}

      {searching ? (
        <View className="bg-card border-input overflow-hidden rounded-md border">
          <Skeleton label={t('Searching…')}>
            <Divided>
              {[16, 11, 14].map((chars) => (
                <View key={chars} className="gap-0.5 px-4 py-3">
                  <TextBone variant="body" chars={chars} />
                  <TextBone variant="caption" chars={chars * 2} />
                </View>
              ))}
            </Divided>
          </Skeleton>
        </View>
      ) : null}

      {suggestions.length ? (
        <View className="bg-card border-input overflow-hidden rounded-md border">
          <Divided>
            {suggestions.map((suggestion) => (
              <Pressable
                key={suggestion.placeId}
                onPress={() => choose(suggestion)}
                accessibilityRole="button"
                className="gap-0.5 px-4 py-3 active:opacity-60"
              >
                <Text variant="body" className="font-body-medium" numberOfLines={1}>
                  {suggestion.mainText}
                </Text>
                {suggestion.secondaryText ? (
                  <Text variant="caption" numberOfLines={1}>
                    {suggestion.secondaryText}
                  </Text>
                ) : null}
              </Pressable>
            ))}
            {/* Google requires the attribution wherever its suggestions show
                without a Google map beside them. */}
            <Text variant="caption" className="px-4 py-2 text-right">
              {t('Powered by Google')}
            </Text>
          </Divided>
        </View>
      ) : null}
    </Field>
  );
}
