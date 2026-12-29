import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { Field } from '@/components/molecules/field';
import { Divided } from '@/components/molecules/list-card';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useT } from '@/lib/i18n';
import { newId } from '@/lib/id';
import { autocomplete, placeDetails, placesKey, type PickedPlace, type Suggestion } from '@/lib/places';

/** Long enough that a burst of typing is one request, short enough to feel live. */
const DEBOUNCE_MS = 450;
/** Two letters match half the planet; not worth a billed request. */
const MIN_CHARS = 3;

/**
 * Address input with Google autocomplete underneath.
 *
 * Typing is free; a request goes out only once the text has rested for
 * DEBOUNCE_MS, is at least MIN_CHARS long, the field is focused, and it is not
 * the address already picked. Picking a suggestion resolves it to coordinates
 * and ends the billing session (see lib/places.ts).
 *
 * Without a key it is a plain text field, so the form still works.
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
  const [results, setResults] = useState<{ query: string; suggestions: Suggestion[]; failed?: boolean }>();
  const [resolving, setResolving] = useState(false);
  // One token from the first request until a pick ends the session.
  const session = useRef<string | null>(null);

  const query = useDebouncedValue(value, DEBOUNCE_MS).trim();
  const enabled = !!placesKey();
  const shouldSearch =
    enabled && focused && query.length >= MIN_CHARS && !(picked && picked.address === value);

  useEffect(() => {
    if (!shouldSearch) return;
    // A newer query cancels the one in flight, so a slow answer for "Gwan"
    // can never overwrite the one for "Gwangjang".
    const controller = new AbortController();
    session.current ??= newId();
    autocomplete(query, session.current, controller.signal).then(
      (suggestions) => setResults({ query, suggestions }),
      () => {
        if (!controller.signal.aborted) setResults({ query, suggestions: [], failed: true });
      }
    );
    return () => controller.abort();
  }, [shouldSearch, query]);

  // Results are kept with the query they answer, and shown only while that is
  // still the query — nothing has to be cleared when the text moves on.
  const current = shouldSearch && results?.query === query ? results : undefined;
  const suggestions = current?.suggestions ?? [];

  const pick = async (suggestion: Suggestion) => {
    Keyboard.dismiss();
    setResolving(true);
    try {
      const place = await placeDetails(suggestion, session.current ?? newId());
      session.current = null;
      onChangeText(place.address);
      onPick(place);
    } catch {
      setResults({ query, suggestions: [], failed: true });
    } finally {
      setResolving(false);
    }
  };

  return (
    <Field label={label}>
      <Input
        value={value}
        onChangeText={(text) => {
          onChangeText(text);
          // Editing a picked address makes it hand-typed again: the pin no
          // longer matches what the field says.
          if (picked) onPick(null);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        autoCorrect={false}
      />

      {resolving ? <Text variant="caption">{t('Finding it on the map…')}</Text> : null}
      {!resolving && picked && picked.address === value ? (
        <Text variant="caption" className="text-settled-strong">
          {t('✓ Pinned on the map')}
        </Text>
      ) : null}
      {current?.failed ? (
        <Text variant="error">
          {t('Address search is unavailable right now. You can still type it in.')}
        </Text>
      ) : null}

      {suggestions.length ? (
        <View className="bg-card border-input overflow-hidden rounded-md border">
          <Divided>
            {suggestions.map((suggestion) => (
              <Pressable
                key={suggestion.placeId}
                onPress={() => pick(suggestion)}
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
