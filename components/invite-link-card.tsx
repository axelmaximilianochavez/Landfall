import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';

import { InviteQrSheet } from '@/components/invite-qr-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { getInvite, resetInvite } from '@/db/sync/invites';
import { savedInvite } from '@/db/sync/saved-invites';
import { getT, useT } from '@/lib/i18n';
import { inviteLabel, inviteMessage, inviteUrl } from '@/lib/invite';

type Result = { token: string } | { error: string };
type LinkState = Result | 'loading';

function fetchLink(make: () => Promise<string>): Promise<Result> {
  return make().then(
    (token) => ({ token }),
    (e: unknown) => ({ error: e instanceof Error ? e.message : getT()('Could not make a link.') })
  );
}

/**
 * The invite link block from the design (People · invite). The link comes
 * from the server (see db/sync/invites.ts). A link saved on this phone shows
 * at once, while the server is checked in the background.
 */
export function InviteLinkCard({ tripId, tripTitle }: { tripId: string; tripTitle: string }) {
  const t = useT();
  const [link, setLink] = useState<LinkState>(() => {
    const token = savedInvite(tripId);
    return token ? { token } : 'loading';
  });
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    let active = true;
    // The saved link may have been replaced on another phone, so ask anyway.
    // If that fails, keep showing the saved link rather than an error.
    fetchLink(() => getInvite(tripId)).then((next) => {
      if (!active) return;
      setLink((now) => {
        const showingSaved = typeof now === 'object' && 'token' in now;
        return 'error' in next && showingSaved ? now : next;
      });
    });
    return () => {
      active = false;
    };
  }, [tripId]);

  const load = (make: (tripId: string) => Promise<string>) => {
    setLink('loading');
    fetchLink(() => make(tripId)).then(setLink);
  };

  // Revert the button label after a moment, and never after unmount.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const token = typeof link === 'object' && 'token' in link ? link.token : null;

  const copy = async () => {
    if (!token) return;
    await Clipboard.setStringAsync(inviteUrl(token));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setCopied(true);
  };

  const share = async () => {
    if (!token) return;
    const url = inviteUrl(token);
    try {
      // Android reads `message`; iOS prefers `url` and appends it.
      await Share.share({ message: inviteMessage(t, tripTitle, token), url });
    } catch {
      // The user dismissing the sheet throws on some platforms — not an error.
    }
  };

  return (
    <View className="bg-paper gap-3 rounded-xl p-4">
      <View className="flex-row items-center justify-between">
        <Text variant="monoSm" className="text-paper-foreground">
          {t('INVITE LINK')}
        </Text>
        {token ? (
          <Pressable onPress={() => load(resetInvite)} hitSlop={8} accessibilityRole="button">
            <Text variant="caption">{t('New link')}</Text>
          </Pressable>
        ) : null}
      </View>

      <View className="bg-card rounded-md px-4 py-[13px]">
        {typeof link === 'object' && 'error' in link ? (
          <Pressable onPress={() => load(getInvite)} accessibilityRole="button">
            <Text variant="bodySm" className="text-muted-foreground">
              {link.error} {t('Tap to try again.')}
            </Text>
          </Pressable>
        ) : (
          <Text variant="mono" className="text-[13.5px]" numberOfLines={1}>
            {token ? inviteLabel(token) : t('Making a link…')}
          </Text>
        )}
      </View>

      <View className="flex-row gap-3">
        <Button className="flex-1" size="sm" onPress={copy} disabled={!token}>
          <Text className="text-[15px]">{copied ? t('Copied') : t('Copy link')}</Text>
        </Button>
        <Button className="flex-1" variant="outline" size="sm" onPress={share} disabled={!token}>
          <Text className="text-[15px]">{t('Share')}</Text>
        </Button>
      </View>
      <Button variant="outline" size="sm" onPress={() => setShowQr(true)} disabled={!token}>
        <Text className="text-[15px]">{t('Show QR')}</Text>
      </Button>

      {token ? (
        <Text variant="caption">{t('Anyone with this link can join. New link stops the old one.')}</Text>
      ) : null}

      {token ? (
        <InviteQrSheet
          visible={showQr}
          token={token}
          tripTitle={tripTitle}
          onClose={() => setShowQr(false)}
        />
      ) : null}
    </View>
  );
}
