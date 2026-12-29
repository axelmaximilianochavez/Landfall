import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useInvitePreview, useJoinEvent } from '@/api/invites/invites';
import { Button } from '@/components/atoms/button';
import { LandfallLogo } from '@/components/atoms/landfall-logo';
import { Text } from '@/components/atoms/text';
import { LoadBoundary } from '@/components/molecules/load-boundary';
import { GoogleSignIn } from '@/components/organisms/account/google-sign-in';
import { InviteSkeleton, JoinTripForm } from '@/components/organisms/people/join-trip-form';
import { useAuthUser, type AuthUser } from '@/lib/auth';
import { formatTripDates } from '@/lib/date';
import { messageOf } from '@/lib/error';
import { useT } from '@/lib/i18n';
import { isInviteToken } from '@/lib/invite';
import { useProfile } from '@/lib/profile';

/**
 * Where an invite link lands: landfall://j/<token>, opened by the page at
 * axelchavez.com/landfall/join (see lib/invite.ts). Sign in, see the event,
 * join, and the event downloads. Already on it: just open the event.
 */
export default function JoinTrip() {
  const t = useT();
  const { code = '' } = useLocalSearchParams<{ code: string }>();
  const stored = useAuthUser();
  const [justSignedIn, setJustSignedIn] = useState<AuthUser | null>(null);
  const user = justSignedIn ?? stored;

  if (!isInviteToken(code)) {
    return (
      <Notice title={t('This invite link is broken')} message={t('Ask for the link again, and open it the whole way.')} />
    );
  }

  if (user === undefined) return <InviteSkeleton />;

  if (!user) {
    return (
      <Notice
        title={t("You're invited to an event")}
        message={t('Sign in with Google to see the event and join it.')}
        back={false}
      >
        <View className="mt-4 w-full">
          <GoogleSignIn onSignedIn={setJustSignedIn} />
        </View>
      </Notice>
    );
  }

  return (
    <LoadBoundary
      name="invite"
      skeleton={<InviteSkeleton />}
      failed={(error) => <Notice title={t("This invite can't be opened")} message={messageOf(error)} />}
    >
      <Invite token={code} user={user} />
    </LoadBoundary>
  );
}

/** The event you are invited to, for someone signed in. */
function Invite({ token, user }: { token: string; user: AuthUser }) {
  const t = useT();
  const { data: trip } = useInvitePreview(token, user.id);
  const { profile } = useProfile();
  const join = useJoinEvent();

  if (!profile) return <InviteSkeleton />;

  if (trip.joined) {
    return (
      <Notice
        title={t("You're already in this event")}
        message={`${trip.title} · ${formatTripDates(t, trip.startDate, trip.endDate)}`}
      >
        <Button size="block" className="mt-4" onPress={() => router.replace(`/trip/${trip.tripId}`)}>
          <Text>{t('Open event')}</Text>
        </Button>
      </Notice>
    );
  }

  const pressJoin = (name: string, meId: string | null) =>
    join.mutate(
      { token, name, meId },
      {
        // If the download failed, the dashboard shows the trip after the next sync.
        onSuccess: ({ tripId, downloaded }) => router.replace(downloaded ? `/trip/${tripId}` : '/dashboard'),
      }
    );

  return (
    <JoinTripForm
      trip={trip}
      defaultName={profile.name || user.name}
      // Still busy after it worked, until the event opens.
      busy={join.isPending || join.isSuccess}
      error={join.error ? messageOf(join.error) : null}
      onJoin={pressJoin}
    />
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
      <Text variant="muted" className="text-center">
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
