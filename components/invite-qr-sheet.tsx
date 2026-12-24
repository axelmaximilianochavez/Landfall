import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useT } from '@/lib/i18n';
import { inviteUrl } from '@/lib/invite';
import { qrCode } from '@/lib/qr';

/**
 * The invite link as a QR code, for a friend who is right here. Their camera
 * opens the join page, the same as tapping the link (see lib/invite.ts).
 */
export function InviteQrSheet({
  visible,
  token,
  tripTitle,
  onClose,
}: {
  visible: boolean;
  token: string;
  tripTitle: string;
  onClose: () => void;
}) {
  const t = useT();
  const { width, height } = useWindowDimensions();
  const side = Math.min(width - 72, height * 0.45, 300);
  const qr = useMemo(() => qrCode(inviteUrl(token)), [token]);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
    >
      <View className="gap-[4px]">
        <Text variant="h2" className="text-[22px]" numberOfLines={2}>
          {t('Join {trip}', { trip: tripTitle })}
        </Text>
        <Text variant="bodySm" className="text-muted-foreground">
          {t("Your friend scans this with their phone's camera.")}
        </Text>
      </View>

      {/* Always black on white: scanners need the contrast. */}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('QR code to join {trip}', { trip: tripTitle })}
        className="self-center overflow-hidden rounded-lg"
        // Black on white in both themes, so every camera can read it.
        style={{ backgroundColor: '#FFFFFF' }}
      >
        <Svg width={side} height={side} viewBox={`0 0 ${qr.size} ${qr.size}`}>
          <Path d={qr.path} fill="#000000" />
        </Svg>
      </View>

      <Text variant="caption" className="text-center">
        {t('They need the Landfall app and a Google account.')}
      </Text>

      <Button size="block" onPress={onClose}>
        <Text>{t('Done')}</Text>
      </Button>
    </Sheet>
  );
}
