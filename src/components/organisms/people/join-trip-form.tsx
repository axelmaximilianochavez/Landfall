import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { InvitePreview } from '@/api/invites/invites-types';
import { Avatar, AvatarStack } from '@/components/atoms/avatar';
import { Icon } from '@/components/atoms/icon';
import { IconCircle } from '@/components/atoms/icon-circle';
import { LandfallLogo } from '@/components/atoms/landfall-logo';
import { Bone, Skeleton, TextBone } from '@/components/atoms/skeleton';
import { Text } from '@/components/atoms/text';
import { ConfirmDialog } from '@/components/molecules/confirm-dialog';
import { TextField } from '@/components/molecules/field';
import { Rows } from '@/components/molecules/rows';
import { Section } from '@/components/molecules/section';
import { SubmitButton } from '@/components/molecules/submit-button';
import { FormScreen } from '@/components/templates/form-screen';
import { formatTripDates } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { plural, useT } from '@/lib/i18n';
import { similarName } from '@/lib/person';

/** Not one of the names on the list. */
const NEW = 'new';

/**
 * What someone opening an invite link sees, once the event has been fetched.
 * Names typed by a friend come first: say which one is you, or that none is,
 * before you can type your own. Else you would be on the event twice.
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
  let missing: string | null = null;
  // Also when the one you picked has just joined from another phone.
  if (!me && pick !== NEW) missing = t('Pick who you are.');
  else if (!me && !name.trim()) missing = t('Add your name.');

  const join = (meId: string | null) => {
    setAsking(false);
    onJoin(name.trim(), meId);
  };
  const submit = () => {
    if (busy || missing) return;
    if (!me && twin) return setAsking(true);
    join(me?.id ?? null);
  };

  return (
    <>
      <FormScreen contentClassName="gap-6 px-6 pb-6 pt-8">
        <InviteHeader trip={trip} />

        {typed.length ? (
          <View accessibilityRole="radiogroup">
            <Section title={t('Are you one of these people?')}>
              <Rows>
                {typed.map((person) => (
                  <Choice
                    key={person.id}
                    label={person.name}
                    selected={pick === person.id}
                    onPress={() => setPick(person.id)}
                  >
                    <Avatar index={trip.people.indexOf(person)} name={person.name} size="lg" />
                  </Choice>
                ))}
                <Choice label={t("I'm not on this list")} selected={pick === NEW} onPress={() => setPick(NEW)}>
                  <IconCircle icon="account-plus-outline" tint="transit" />
                </Choice>
              </Rows>
              <Text variant="caption">
                {t('Pick your name, and what was already logged for it becomes yours.')}
              </Text>
            </Section>
          </View>
        ) : null}

        {pick === NEW ? (
          <TextField
            label={t('Your name')}
            value={name}
            onChangeText={setName}
            placeholder={t('What the others should see')}
            returnKeyType="done"
            onSubmitEditing={submit}
          />
        ) : null}

        {error ? (
          <Text variant="bodySm" className="text-owed-strong text-center">
            {error}
          </Text>
        ) : null}

        <SubmitButton
          label={busy ? t('Joining…') : me ? t('Join as {name}', { name: me.name }) : t('Join event')}
          missing={missing}
          busy={busy}
          onPress={submit}
        />

        <Text variant="caption" className="text-center">
          {t('Anyone in an event can add and change things.')}
        </Text>
      </FormScreen>

      {twin ? (
        <ConfirmDialog
          visible={asking}
          action="change"
          icon="ant:user"
          title={t('Are you {name}?', { name: twin.name })}
          message={t('This name is already on the list. If it is you, what was already logged for it becomes yours.')}
          confirmLabel={t("Yes, that's me")}
          cancelLabel={t("No, I'm someone else")}
          onConfirm={() => join(twin.id)}
          onCancel={() => join(null)}
          onDismiss={() => setAsking(false)}
        />
      ) : null}
    </>
  );
}

/** The same page, while the server is asked what the invite is for. */
export function InviteSkeleton() {
  const t = useT();
  return (
    <FormScreen contentClassName="gap-6 px-6 pb-6 pt-8">
      <View className="items-center gap-3">
        <LandfallLogo size={44} />
        <Text variant="eyebrow">{t("YOU'RE INVITED TO")}</Text>
      </View>
      <Skeleton label={t('Opening your invite…')}>
        <View className="-mt-3 gap-6">
          <View className="items-center gap-3">
            <TextBone variant="display" chars={10} className="self-center" />
            <TextBone variant="muted" chars={16} className="self-center" />
            <View className="mt-1 items-center gap-2">
              <Bone className="h-8 w-19 rounded-full" />
              <TextBone variant="caption" chars={22} className="self-center" />
            </View>
          </View>
          <View className="gap-3">
            <TextBone variant="label" chars={20} />
            <Rows>
              {[8, 6, 14].map((chars) => (
                <View key={chars} className="bg-card min-h-16 flex-row items-center gap-3.5 rounded-xs px-4 py-3">
                  <Bone className="size-10 rounded-full" />
                  <TextBone variant="body" chars={chars} className="self-center" />
                </View>
              ))}
            </Rows>
          </View>
          <Bone className="h-13 rounded-lg" />
        </View>
      </Skeleton>
    </FormScreen>
  );
}

/** What you are invited to: its name, its dates, and who is in it. */
function InviteHeader({ trip }: { trip: InvitePreview }) {
  const t = useT();
  return (
    <View className="items-center gap-3">
      <LandfallLogo size={44} />
      <Text variant="eyebrow">{t("YOU'RE INVITED TO")}</Text>
      <Text variant="display" className="text-center">
        {trip.title}
      </Text>
      <Text variant="muted">{formatTripDates(t, trip.startDate, trip.endDate)}</Text>
      {trip.people.length ? (
        <View className="mt-1 items-center gap-2">
          <AvatarStack
            people={trip.people.map((person) => ({ displayName: person.name }))}
            ringClassName="border-background"
          />
          <Text variant="caption">
            {plural(t, trip.people.length, '1 person already in this event', '{n} people already in this event')}
          </Text>
        </View>
      ) : null}
    </View>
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
  return (
    <Pressable
      onPress={() => {
        haptics.pick();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      className="bg-card min-h-16 flex-row items-center gap-3.5 rounded-xs px-4 py-3 active:opacity-70"
    >
      {children}
      <Text variant="body" numberOfLines={1} className="font-body-medium flex-1">
        {label}
      </Text>
      <Icon
        name={selected ? 'check-circle' : 'circle-outline'}
        size="2xl"
        color={selected ? 'foreground' : 'subtle'}
      />
    </Pressable>
  );
}
