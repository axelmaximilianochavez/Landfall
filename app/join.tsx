import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useT } from '@/lib/i18n';
import { inviteTokenFrom } from '@/lib/invite';

/**
 * Scan a friend's invite QR (components/invite-qr-sheet.tsx) from inside the
 * app, without the browser. A good code opens the invite, app/j/[code].tsx.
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
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.replace(`/j/${token}`);
  };

  if (!permission || firstTime) {
    return (
      <View className="bg-foreground flex-1 items-center justify-center">
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView className="bg-background flex-1 px-5 pt-3">
        <BackButton fallback="/dashboard" />
        <View className="flex-1 items-center justify-center gap-3 px-3">
          <Text variant="h3" className="text-center">
            {t('Landfall needs the camera')}
          </Text>
          <Text variant="bodySm" className="text-muted-foreground text-center">
            {t('It is only used to read the QR code of the invite.')}
          </Text>
          <Button
            size="sm"
            className="mt-2"
            onPress={() => (permission.canAskAgain ? askPermission() : Linking.openSettings())}
          >
            <Text>{permission.canAskAgain ? t('Allow camera') : t('Open Settings')}</Text>
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View className="bg-foreground flex-1">
      <StatusBar style="light" />
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => onScanned(data)}
      />
      <SafeAreaView className="flex-1 justify-between px-5 pb-6 pt-3">
        <BackButton fallback="/dashboard" />
        <View className="h-[250px] w-[250px] self-center rounded-3xl border-[3px] border-white/90" />
        <View className="bg-background gap-[4px] rounded-3xl p-5">
          <Text variant="h3">{t('Join a trip')}</Text>
          <Text variant="bodySm" className={wrongCode ? 'text-owed-strong' : 'text-muted-foreground'}>
            {wrongCode
              ? t('This is not a Landfall invite. Try the QR from the trip.')
              : t('On your friend’s phone: open the trip, then People, then Show QR. Point the camera at it.')}
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}
