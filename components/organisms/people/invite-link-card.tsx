import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';
import { InviteQrSheet } from '@/components/organisms/people/invite-qr-sheet';
import { useFlash } from '@/hooks/use-flash';
import { useInviteLink } from '@/hooks/use-invite-link';
import { haptics } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import { inviteLabel, inviteMessage, inviteUrl } from '@/lib/invite';

/** The invite link block from the design (People · invite). */
export function InviteLinkCard({ tripId, tripTitle }: { tripId: string; tripTitle: string }) {
  const t = useT();
  const { token, problem, retry, renew } = useInviteLink(tripId);
  const [copied, showCopied] = useFlash();
  const [showQr, setShowQr] = useState(false);

  const copy = async () => {
    if (!token) return;
    await Clipboard.setStringAsync(inviteUrl(token));
    haptics.press();
    showCopied();
  };

  const share = async () => {
    if (!token) return;
    try {
      // Android reads `message`; iOS prefers `url` and appends it.
      await Share.share({ message: inviteMessage(t, tripTitle, token), url: inviteUrl(token) });
    } catch {
      // The user dismissing the sheet throws on some platforms — not an error.
    }
  };

  return (
    <View className="bg-paper gap-3 rounded-xl p-4">
      <View className="flex-row items-center justify-between">
        <Text variant="eyebrow" className="text-paper-foreground">
          {t('INVITE LINK')}
        </Text>
        {token ? (
          <TextButton variant="caption" onPress={renew}>
            {t('New link')}
          </TextButton>
        ) : null}
      </View>

      <View className="bg-card rounded-md px-4 py-3.25">
        {problem ? (
          <Pressable onPress={retry} accessibilityRole="button">
            <Text variant="muted">
              {problem} {t('Tap to try again.')}
            </Text>
          </Pressable>
        ) : (
          <Text variant="monoMd" numberOfLines={1}>
            {token ? inviteLabel(token) : t('Making a link…')}
          </Text>
        )}
      </View>

      <View className="flex-row gap-3">
        <Button className="flex-1" size="md" onPress={copy} disabled={!token}>
          <Text>{copied ? t('Copied') : t('Copy link')}</Text>
        </Button>
        <Button className="flex-1" variant="outline" size="md" onPress={share} disabled={!token}>
          <Text>{t('Share')}</Text>
        </Button>
      </View>
      <Button variant="outline" size="md" onPress={() => setShowQr(true)} disabled={!token}>
        <Text>{t('Show QR')}</Text>
      </Button>

      {token ? (
        <>
          <Text variant="caption">{t('Anyone with this link can join. New link stops the old one.')}</Text>
          <InviteQrSheet
            visible={showQr}
            token={token}
            tripTitle={tripTitle}
            onClose={() => setShowQr(false)}
          />
        </>
      ) : null}
    </View>
  );
}
