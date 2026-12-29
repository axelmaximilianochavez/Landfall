import { router } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/atoms/text';
import { CurrencyPicker } from '@/components/molecules/currency-picker';
import { DateField } from '@/components/molecules/date-field';
import { FieldRow, TextField } from '@/components/molecules/field';
import { SubmitButton } from '@/components/molecules/submit-button';
import { CompanionsField } from '@/components/organisms/people/companions-field';
import { DestinationsField } from '@/components/organisms/trip/destinations-field';
import { FeatureChecks, KindPicker } from '@/components/organisms/trip/kind-picker';
import { FormScreen } from '@/components/templates/form-screen';
import { useEventForm } from '@/hooks/use-event-form';
import { EVENT_KINDS } from '@/lib/features';
import { useT } from '@/lib/i18n';

export default function NewEvent() {
  const t = useT();
  const form = useEventForm();
  const { state, patch } = form;
  const { startDate, endDate } = state;

  const save = () => {
    const tripId = form.save();
    // Straight into the event you just made, and replace so Back returns to the list.
    if (tripId) router.replace(`/trip/${tripId}`);
  };

  return (
    <FormScreen
      contentClassName="gap-5.5 pt-6"
      footer={<SubmitButton label={t('Create event')} missing={form.missing} onPress={save} />}
    >
      <View className="gap-1.25">
        <Text variant="page">{t('New event')}</Text>
        <Text variant="muted">{t('Pick what it is, then check what you need.')}</Text>
      </View>

      <View className="gap-3.5">
        <KindPicker value={state.kind} onChange={form.pickKind} />
        <FeatureChecks value={state.features} onChange={(features) => patch({ features })} />
      </View>

      <TextField
        label={t('Event name')}
        value={state.title}
        onChangeText={(title) => patch({ title })}
        placeholder={t(EVENT_KINDS[state.kind].example)}
      />

      {form.oneDay ? (
        <FieldRow>
          <DateField label={t('Date')} value={form.day} onChange={form.pickDay} />
        </FieldRow>
      ) : (
        <FieldRow>
          <DateField
            label={t('Start')}
            value={startDate}
            onChange={(next) => patch({ startDate: next })}
            max={endDate}
          />
          <DateField
            label={t('End')}
            value={endDate}
            onChange={(next) => patch({ endDate: next })}
            min={startDate}
          />
        </FieldRow>
      )}

      {form.withDestinations ? (
        <DestinationsField
          destinations={state.destinations}
          tripStart={startDate}
          tripEnd={endDate}
          onChange={(destinations) => patch({ destinations })}
        />
      ) : null}

      <CompanionsField
        names={state.companions}
        draft={state.companionDraft}
        onNames={(companions) => patch({ companions })}
        onDraft={(companionDraft) => patch({ companionDraft })}
      />

      {state.features.includes('expenses') ? (
        <View className="gap-1.75">
          <CurrencyPicker
            label={t('Show totals in')}
            value={form.baseCurrency}
            onChange={(currency) => patch({ currency })}
            recent={[form.defaultCurrency]}
          />
          <Text variant="caption">
            {t('For everyone in this event. You can still add expenses in any currency, but this cannot be changed later.')}
          </Text>
        </View>
      ) : null}
    </FormScreen>
  );
}
