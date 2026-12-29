import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/atoms/back-button';
import { Button } from '@/components/atoms/button';
import { InkStatusBar } from '@/components/atoms/ink-status-bar';
import { Text } from '@/components/atoms/text';
import { haptics } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import { inviteTokenFrom } from '@/lib/invite';
import { light } from '@/theme/palette';

/**
 * Scan a friend's invite QR from inside the app, without the browser.
 * A good code opens the invite, app/j/[code].tsx.
 */
export default function ScanInvite() {
  const t = useT();
  const [permission, askPermission] = useCameraPermissions();
  const [wrongCode, setWrongCode] = useState(false);
  // The camera reports the same code many times a second. Open it once.
  const opened = useRef(false);

  // First time here: ask at once. After a "no", the button below asks.
  const firstTime = permission?.status === 'undetermined';
  useEffect(() => {
    if (firstTime) askPermission();
  }, [firstTime, askPermission]);

  const onScanned = (text: string) => {
    if (opened.current) return;
    const token = inviteTokenFrom(text);
    setWrongCode(!token);
    if (!token) return;
    opened.current = true;
    haptics.done();
    router.replace(`/j/${token}`);
  };

  if (!permission || firstTime) {
    return (
      <View className="bg-ink flex-1 items-center justify-center">
        <ActivityIndicator color={light.white} />
      </View>
    );
  }

  if (!permission.granted) {
    const { canAskAgain } = permission;
    return (
      <SafeAreaView className="bg-background flex-1 px-5 pt-3">
        <BackButton fallback="/dashboard" />
        <View className="flex-1 items-center justify-center gap-3 px-3">
          <Text variant="h3" className="text-center">
            {t('Landfall needs the camera')}
          </Text>
          <Text variant="muted" className="text-center">
            {t('It is only used to read the QR code of the invite.')}
          </Text>
          <Button
            size="sm"
            className="mt-2"
            onPress={() => (canAskAgain ? askPermission() : Linking.openSettings())}
          >
            <Text>{canAskAgain ? t('Allow camera') : t('Open Settings')}</Text>
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View className="bg-ink flex-1">
      <InkStatusBar />
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => onScanned(data)}
      />
      <SafeAreaView className="flex-1 justify-between px-5 pb-6 pt-3">
        <BackButton fallback="/dashboard" />
        <View className="h-scanner w-scanner self-center rounded-3xl border-4 border-white/90" />
        <View className="bg-background gap-1 rounded-3xl p-5">
          <Text variant="h3">{t('Join an event')}</Text>
          <Text variant="bodySm" className={wrongCode ? 'text-owed-strong' : 'text-muted-foreground'}>
            {wrongCode
              ? t('This is not a Landfall invite. Try the QR from the event.')
              : t('On your friend’s phone: open the event, then People, then Show QR. Point the camera at it.')}
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}
