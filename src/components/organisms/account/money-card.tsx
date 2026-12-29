import { View } from 'react-native';

import { Text } from '@/components/atoms/text';
import type { CurrencyTotals } from '@/db/queries/account';
import { useT } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';

/** What you paid and what you owe in one currency. A positive net means the others owe you. */
export function MoneyCard({ totals }: { totals: CurrencyTotals }) {
  const t = useT();
  const { currency, paidMinor, shareMinor, netMinor } = totals;

  let headline = { text: t('All square'), color: 'text-foreground' };
  if (netMinor > 0) {
    headline = { text: t("You're owed {amount}", { amount: formatMoney(netMinor, currency) }), color: 'text-settled-strong' };
  } else if (netMinor < 0) {
    headline = { text: t('You owe {amount}', { amount: formatMoney(-netMinor, currency) }), color: 'text-owed-strong' };
  }

  return (
    <View className="bg-paper gap-3 rounded-xl p-4">
      <Text variant="eyebrow" className="text-paper-foreground">
        {t('EVENTS IN {currency}', { currency })}
      </Text>
      <Text variant="metricSm" className={headline.color}>
        {headline.text}
      </Text>
      <View className="border-border flex-row justify-between border-t pt-3">
        <View className="gap-1">
          <Text variant="eyebrow">{t('YOU PAID')}</Text>
          <Text variant="monoMd">{formatMoney(paidMinor, currency)}</Text>
        </View>
        <View className="items-end gap-1">
          <Text variant="eyebrow">{t('YOUR SHARE')}</Text>
          <Text variant="monoMd">{formatMoney(shareMinor, currency)}</Text>
        </View>
      </View>
    </View>
  );
}
