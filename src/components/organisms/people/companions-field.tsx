import { View } from 'react-native';

import { Avatar } from '@/components/atoms/avatar';
import { Button } from '@/components/atoms/button';
import { Chip } from '@/components/atoms/chip';
import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { Section } from '@/components/molecules/section';
import { useT } from '@/lib/i18n';

/** The names of who comes to a new event. Tap a name to take it off. */
export function CompanionsField({
  names,
  draft,
  onNames,
  onDraft,
}: {
  names: string[];
  /** The name being typed, not added yet. */
  draft: string;
  onNames: (names: string[]) => void;
  onDraft: (draft: string) => void;
}) {
  const t = useT();
  const waiting = draft.trim();
  const add = () => {
    if (!waiting) return;
    onNames([...names, waiting]);
    onDraft('');
  };

  return (
    <Section title={t("Who's coming")}>
      {names.length ? (
        <View className="flex-row flex-wrap gap-2">
          {names.map((name, index) => (
            <Chip
              key={`${name}-${index}`}
              size="picture"
              label={name}
              accessibilityLabel={t('Remove {name}', { name })}
              // You are the first person, so the others start at 1.
              left={<Avatar index={index + 1} name={name} size="xs" />}
              onPress={() => onNames(names.filter((_, i) => i !== index))}
            />
          ))}
        </View>
      ) : null}
      <View className="flex-row gap-2">
        <Input
          value={draft}
          onChangeText={onDraft}
          placeholder={t('Add someone')}
          className="flex-1"
          returnKeyType="done"
          onSubmitEditing={add}
        />
        <Button variant="outline" onPress={add} disabled={!waiting}>
          <Text>{t('Add')}</Text>
        </Button>
      </View>
    </Section>
  );
}
