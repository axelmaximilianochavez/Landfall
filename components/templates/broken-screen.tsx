import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/atoms/back-button';
import { Button } from '@/components/atoms/button';
import { RepairLogo } from '@/components/atoms/repair-logo';
import { Text } from '@/components/atoms/text';
import { TopoBackdrop } from '@/components/atoms/topo-backdrop';
import { useT } from '@/lib/i18n';
import { restartApp } from '@/lib/restart-app';

/** In place of a screen, or the whole app, that broke. */
export function BrokenScreen({
  error,
  back,
  onRetry,
}: {
  error: Error;
  /** A back button. Not on the home screen: there is nowhere to go. */
  back?: boolean;
  /** Draws it again. Without it, only a restart helps. */
  onRetry?: () => void;
}) {
  const t = useT();
  const restart = () => restartApp('Restart after an error');
  return (
    <View className="bg-background flex-1">
      <TopoBackdrop />
      <SafeAreaView edges={['top', 'bottom']} className="flex-1">
        <View className="flex-1 px-5 pb-5 pt-4">
          {back ? (
            <View className="self-start">
              <BackButton fallback="/dashboard" />
            </View>
          ) : null}

          <View role="alert" className="flex-1 items-center justify-center gap-6">
            <RepairLogo />
            <View className="max-w-dialog items-center gap-2.5">
              <Text variant="eyebrow">{t('UNDER REPAIR')}</Text>
              <Text variant="h1" className="text-center">
                {t('Sorry, something broke')}
              </Text>
              <Text variant="body" className="text-muted-foreground text-center">
                {t('We are tightening the bolts. Everything you saved is still on this phone.')}
              </Text>
              {/* Only while developing: it can hold private data, and says nothing to most people. */}
              {__DEV__ ? (
                <Text variant="monoSm" className="text-owed-strong text-center" numberOfLines={4}>
                  {error.message}
                </Text>
              ) : null}
            </View>
          </View>

          {onRetry ? (
            <View className="gap-2">
              <Button size="block" onPress={onRetry}>
                <Text>{t('Try again')}</Text>
              </Button>
              <Button size="block" variant="ghost" onPress={restart}>
                <Text>{t('Restart the app')}</Text>
              </Button>
            </View>
          ) : (
            <Button size="block" onPress={restart}>
              <Text>{t('Restart the app')}</Text>
            </Button>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}
