import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LandfallLogo } from '@/components/landfall-logo';
import { AvatarStack } from '@/components/ui/avatar-stack';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import type { InvitePreview } from '@/db/sync/invites';
import { formatTripDates } from '@/lib/date';
import { plural, useT } from '@/lib/i18n';

/** What someone opening an invite link sees, once the trip has been fetched. */
export function JoinTripForm({
  trip,
  defaultName,
  busy,
  error,
  onJoin,
}: {
  trip: InvitePreview;
  defaultName: string;
  busy: boolean;
  error: string | null;
  onJoin: (name: string, meId: string | null) => void;
}) {
  const t = useT();
  const [name, setName] = useState(defaultName);
  const [meId, setMeId] = useState<string | null>(null);
  const submit = () => !busy && onJoin(name.trim(), meId);
  // Typed names with no account yet: one of them may be you.
  const typed = trip.people.filter((person) => !person.linked);

  return (
    <SafeAreaView edges={['top', 'bottom']} className="bg-background flex-1">
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <ScrollView contentContainerClassName="gap-6 px-6 pb-6 pt-8" keyboardShouldPersistTaps="handled">
          <View className="items-center gap-3">
            <LandfallLogo size={44} />
            <Text variant="monoSm">{t("YOU'RE INVITED TO")}</Text>
            <Text variant="display" className="text-center">
              {trip.title}
            </Text>
            <Text variant="bodySm" className="text-muted-foreground">
              {formatTripDates(t, trip.startDate, trip.endDate)}
            </Text>
            {trip.people.length ? (
              <View className="mt-1 items-center gap-2">
                <AvatarStack
                  people={trip.people.map((person) => ({ name: person.name }))}
                  size={34}
                  ringClassName="border-background"
                />
                <Text variant="caption">
                  {plural(t, trip.people.length, '1 person already in this event', '{n} people already in this event')}
                </Text>
              </View>
            ) : null}
          </View>

          {typed.length ? (
            <View className="gap-[7px]">
              <Text variant="label">{t('Are you already in the event?')}</Text>
              <View className="flex-row flex-wrap gap-2">
                {typed.map((person) => (
                  <Choice
                    key={person.id}
                    label={person.name}
                    selected={meId === person.id}
                    onPress={() => setMeId(person.id)}
                  />
                ))}
                <Choice label={t('Not on the list')} selected={!meId} onPress={() => setMeId(null)} />
              </View>
              <Text variant="caption">
                {t('Pick your name, and what was already logged for it becomes yours.')}
              </Text>
            </View>
          ) : null}

          {meId ? null : (
            <View className="gap-[7px]">
              <Text variant="label">{t('Your name')}</Text>
              <Input
                value={name}
                onChangeText={setName}
                placeholder={t('What the others should see')}
                returnKeyType="done"
                onSubmitEditing={submit}
              />
            </View>
          )}

          {error ? (
            <Text variant="bodySm" className="text-owed-strong text-center">
              {error}
            </Text>
          ) : null}

          <Button size="block" onPress={submit} disabled={busy}>
            <Text>{busy ? t('Joining…') : t('Join event')}</Text>
          </Button>

          <Text variant="caption" className="text-center">
            {t('Anyone in an event can add and change things.')}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Button
      variant={selected ? 'default' : 'outline'}
      size="chip"
      onPress={onPress}
      accessibilityState={{ selected }}>
      <Text className="text-[13px]">{label}</Text>
    </Button>
  );
}
