import type { ReactNode } from 'react';
import { View } from 'react-native';

import { RepairLogo } from '@/components/atoms/repair-logo';
import { ErrorBoundary } from '@/components/molecules/error-boundary';
import { TryAgain } from '@/components/molecules/try-again';
import { useT } from '@/lib/i18n';

/** Goes around one part of a screen: a card, a tab, a row. When it breaks, only that part says so. */
export function PartBoundary({
  name,
  fills,
  children,
}: {
  /** Where it is, for the log. */
  name: string;
  /** The part fills the page, so the card needs the margins of a page. */
  fills?: boolean;
  children: ReactNode;
}) {
  return (
    <ErrorBoundary
      name={name}
      fallback={(_, retry) => (
        <View className={fills ? 'px-5 pt-6' : undefined}>
          <BrokenPart onRetry={retry} />
        </View>
      )}
    >
      {children}
    </ErrorBoundary>
  );
}

function BrokenPart({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <View className="bg-card flex-row items-center gap-3 rounded-lg px-4 py-3">
      <RepairLogo small />
      <View className="flex-1">
        <TryAgain problem={t('This part is not working right now.')} onPress={onRetry} />
      </View>
    </View>
  );
}
