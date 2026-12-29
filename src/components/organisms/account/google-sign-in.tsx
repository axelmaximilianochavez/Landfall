import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { signInWithGoogle, type AuthUser } from '@/lib/auth';
import { messageOf } from '@/lib/error';
import { applyGoogleProfile } from '@/lib/google-profile';
import { useT } from '@/lib/i18n';

/** The Google button, and why it did not work. */
export function GoogleSignIn({ onSignedIn }: { onSignedIn: (user: AuthUser) => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const signIn = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const user = await signInWithGoogle();
      if (user) {
        await applyGoogleProfile(user);
        // Stays busy: the next screen is on its way.
        return onSignedIn(user);
      }
      // null: the Google sheet was closed.
    } catch (error) {
      setProblem(messageOf(error, t('Could not sign in with Google.')));
    }
    setBusy(false);
  };

  return (
    <View className="gap-3">
      <Button size="block" icon="ant:google" disabled={busy} onPress={signIn}>
        <Text>{busy ? t('Signing in…') : t('Continue with Google')}</Text>
      </Button>
      {problem ? (
        <Text variant="bodySm" className="text-owed-strong text-center">
          {problem}
        </Text>
      ) : null}
    </View>
  );
}
