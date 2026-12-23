import { AntDesign } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JoinTripForm } from '@/components/join-trip-form';
import { LandfallLogo } from '@/components/landfall-logo';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { isOnTrip } from '@/db/queries/trip';
import { joinWithInvite, previewInvite, type InvitePreview } from '@/db/sync/invites';
import { signInWithGoogle, useAuthUser, type AuthUser } from '@/lib/auth';
import { formatTripDates } from '@/lib/date';
import { applyGoogleProfile } from '@/lib/google-profile';
import { getT, useT } from '@/lib/i18n';
import { isInviteToken } from '@/lib/invite';
import { useProfile } from '@/lib/profile';
import { useColors } from '@/lib/theme';

/**
 * Where an invite link lands: landfall://j/<token>, opened by the page at
 * axelchavez.com/landfall/join (see lib/invite.ts). Sign in, see the trip,
 * join, and the trip downloads. Already on it: just open the trip.
 */
export default function JoinTrip() {
  const t = useT();
  const colors = useColors();
  const { code = '' } = useLocalSearchParams<{ code: string }>();
  const stored = useAuthUser();
  const [justSignedIn, setJustSignedIn] = useState<AuthUser | null>(null);
  const user = justSignedIn ?? stored;
  const { profile } = useProfile();

  const [trip, setTrip] = useState<(InvitePreview & { joined: boolean }) | { error: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validCode = isInviteToken(code);

  // Fetch the trip once signed in. The server only shows it to a signed-in user.
  useEffect(() => {
    if (!user || !validCode) return;
    let active = true;
    previewInvite(code)
      .then((preview) => active && setTrip({ ...preview, joined: isOnTrip(preview.tripId, user.id) }))
      .catch((e: unknown) => active && setTrip({ error: messageOf(e) }));
    return () => {
      active = false;
    };
  }, [user, code, validCode]);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const signedIn = await signInWithGoogle();
      if (!signedIn) return; // closed the Google sheet
      await applyGoogleProfile(signedIn);
      setJustSignedIn(signedIn);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const join = async (name: string, meId: string | null) => {
    setBusy(true);
    setError(null);
    try {
      const { tripId, downloaded } = await joinWithInvite(code, name, meId);
      // If the download failed, the dashboard shows the trip after the next sync.
      router.replace(downloaded ? `/trip/${tripId}` : '/dashboard');
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  if (!validCode) {
    return (
      <Notice title={t('This invite link is broken')} message={t('Ask for the link again, and open it the whole way.')} />
    );
  }

  if (user === undefined) return <Loading />;

  if (!user) {
    return (
      <Notice
        title={t("You're invited to an event")}
        message={t('Sign in with Google to see the event and join it.')}
        back={false}>
        <View className="mt-4 w-full gap-3">
          <Button size="block" disabled={busy} onPress={signIn} className="flex-row gap-[10px]">
            <AntDesign name="google" size={17} color={busy ? colors.subtle : colors.primaryForeground} />
            <Text>{busy ? t('Signing in…') : t('Continue with Google')}</Text>
          </Button>
          {error ? (
            <Text variant="bodySm" className="text-owed-strong text-center">
              {error}
            </Text>
          ) : null}
        </View>
      </Notice>
    );
  }

  if (!trip || !profile) return <Loading />;

  if ('error' in trip) return <Notice title={t("This invite can't be opened")} message={trip.error} />;

  if (trip.joined) {
    return (
      <Notice
        title={t("You're already in this event")}
        message={`${trip.title} · ${formatTripDates(t, trip.startDate, trip.endDate)}`}>
        <Button size="block" className="mt-4" onPress={() => router.replace(`/trip/${trip.tripId}`)}>
          <Text>{t('Open event')}</Text>
        </Button>
      </Notice>
    );
  }

  return (
    <JoinTripForm
      trip={trip}
      defaultName={profile.name || user.name}
      busy={busy}
      error={error}
      onJoin={join}
    />
  );
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : getT()('Something went wrong. Try again.');
}

function Loading() {
  const t = useT();
  return (
    <SafeAreaView className="bg-background flex-1 items-center justify-center gap-3">
      <ActivityIndicator />
      <Text variant="bodySm" className="text-muted-foreground">
        {t('Opening your invite…')}
      </Text>
    </SafeAreaView>
  );
}

/** A centered message with the logo, and a way back to the app. */
function Notice({
  title,
  message,
  back = true,
  children,
}: {
  title: string;
  message: string;
  back?: boolean;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <SafeAreaView className="bg-background flex-1 items-center justify-center gap-3 px-8">
      <LandfallLogo size={44} />
      <Text variant="h3" className="text-center">
        {title}
      </Text>
      <Text variant="bodySm" className="text-muted-foreground text-center">
        {message}
      </Text>
      {children}
      {back ? (
        <Button variant="outline" size="sm" className="mt-2" onPress={() => router.replace('/')}>
          <Text>{t('Back to Landfall')}</Text>
        </Button>
      ) : null}
    </SafeAreaView>
  );
}
