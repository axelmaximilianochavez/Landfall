import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LandfallLogo } from '@/components/landfall-logo';
import { AvatarStack, initialOf, PersonAvatar } from '@/components/ui/avatar-stack';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { IconCircle, Rows } from '@/components/ui/rows';
import { Text } from '@/components/ui/text';
import type { InvitePreview } from '@/db/sync/invites';
import { formatTripDates } from '@/lib/date';
import { plural, useT } from '@/lib/i18n';
import { similarName } from '@/lib/person';
import { useColors } from '@/lib/theme';

/** Not one of the names on the list. */
const NEW = 'new';

/**
 * What someone opening an invite link sees, once the trip has been fetched.
 * Names typed by a friend come first: say which one is you, or that none is,
 * before you can type your own. Else you would be on the trip twice.
 */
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
  // Typed names with no account yet: one of them may be you.
  const typed = trip.people.filter((person) => !person.linked);
  const [name, setName] = useState(defaultName);
  /** A person's id, NEW, or null when not answered yet. */
  const [pick, setPick] = useState<string | null>(typed.length ? null : NEW);
  const [asking, setAsking] = useState(false);

  const me = typed.find((person) => person.id === pick);
  const twin = similarName(typed, name);
  const ready = !!me || (pick === NEW && !!name.trim());

  const join = (meId: string | null) => {
    setAsking(false);
    onJoin(name.trim(), meId);
  };
  const submit = () => {
    if (busy || !ready) return;
    if (!me && twin) return setAsking(true);
    join(me?.id ?? null);
  };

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
            <View className="gap-[9px]" accessibilityRole="radiogroup">
              <Text variant="label">{t('Are you one of these people?')}</Text>
              <Rows>
                {typed.map((person) => (
                  <Choice
                    key={person.id}
                    label={person.name}
                    selected={pick === person.id}
                    onPress={() => setPick(person.id)}
                  >
                    <PersonAvatar index={trip.people.indexOf(person)} initial={initialOf(person.name)} size={40} />
                  </Choice>
                ))}
                <Choice label={t("I'm not on this list")} selected={pick === NEW} onPress={() => setPick(NEW)}>
                  <IconCircle icon="account-plus-outline" tint="transit" />
                </Choice>
              </Rows>
              <Text variant="caption">
                {t('Pick your name, and what was already logged for it becomes yours.')}
              </Text>
            </View>
          ) : null}

          {pick === NEW ? (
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
          ) : null}

          {error ? (
            <Text variant="bodySm" className="text-owed-strong text-center">
              {error}
            </Text>
          ) : null}

          <Button size="block" onPress={submit} disabled={busy || !ready}>
            <Text numberOfLines={1} className="shrink">
              {busy ? t('Joining…') : me ? t('Join as {name}', { name: me.name }) : t('Join event')}
            </Text>
          </Button>

          <Text variant="caption" className="text-center">
            {t('Anyone in an event can add and change things.')}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {twin ? (
        <ConfirmDialog
          visible={asking}
          action="change"
          icon="user"
          title={t('Are you {name}?', { name: twin.name })}
          message={t('This name is already on the list. If it is you, what was already logged for it becomes yours.')}
          confirmLabel={t("Yes, that's me")}
          cancelLabel={t("No, I'm someone else")}
          onConfirm={() => join(twin.id)}
          onCancel={() => join(null)}
          onDismiss={() => setAsking(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

/** One answer: a picture, a name, and a circle that fills when picked. */
function Choice({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      className="bg-card min-h-[64px] flex-row items-center gap-[14px] rounded-[6px] px-4 py-3 active:opacity-70"
    >
      {children}
      <Text variant="body" numberOfLines={1} className="font-body-medium flex-1">
        {label}
      </Text>
      <MaterialCommunityIcons
        name={selected ? 'check-circle' : 'circle-outline'}
        size={22}
        color={selected ? colors.foreground : colors.subtle}
      />
    </Pressable>
  );
}
