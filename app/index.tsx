import { AntDesign } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { LandfallLogo } from '@/components/landfall-logo';
import { TopoBackdrop } from '@/components/topo-backdrop';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { renameSelf, setSelfPhoto } from '@/db/queries/account';
import { signInWithGoogle, useAuthUser, type AuthUser } from '@/lib/auth';
import { useOnboardingSeen } from '@/lib/onboarding';
import { loadProfile, storeProfile } from '@/lib/profile';

/** The dashed arc with a pin at each end, from the design's login artboard. */
function FlightPath() {
  const { width } = useWindowDimensions();
  const height = (500 / 402) * width;
  return (
    <View style={{ position: 'absolute', top: 80, left: 0, width, height }} pointerEvents="none">
      <Svg width={width} height={height} viewBox="0 0 402 500">
        <Path
          d="M40 300 C 120 160, 250 150, 340 260"
          stroke="#4A8EE0"
          strokeWidth={2}
          strokeDasharray="6 7"
          fill="none"
        />
        <Circle cx={40} cy={300} r={7} fill="#FF6A3D" />
        <Circle cx={340} cy={260} r={7} fill="#FF6A3D" />
      </Svg>
    </View>
  );
}

/** Fills the profile from Google. A name you already typed is kept. */
async function applyGoogleProfile(user: AuthUser) {
  const profile = await loadProfile();
  const name = profile.name || user.name;
  await storeProfile({ ...profile, name, email: user.email, photo: user.photo });
  if (name && name !== profile.name) renameSelf(name);
  setSelfPhoto(user.photo);
}

export default function Login() {
  const signedIn = useAuthUser();
  const { seen } = useOnboardingSeen();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cardOpacity = useSharedValue(1);
  const cardLift = useSharedValue(0);
  const leaving = useRef(false);

  const sheetStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.get(),
    transform: [{ translateY: cardLift.get() }],
  }));

  // `replace` rather than `push` so the back gesture cannot return here.
  //
  // First-time users get the intro first. `seen` is undefined until the flag
  // has been read; treat that as "seen" so a slow read can never block sign-in.
  const nextScreen = seen === false ? '/onboarding' : '/dashboard';
  const goToNextScreen = () => router.replace(nextScreen);

  const signIn = async () => {
    if (busy || leaving.current) return;
    setBusy(true);
    setError(null);
    try {
      const user = await signInWithGoogle();
      if (!user) return; // closed the Google sheet
      await applyGoogleProfile(user);
      leave();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sign in with Google.');
    } finally {
      setBusy(false);
    }
  };

  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    // .set()/.get() rather than .value — the React Compiler (enabled in
    // app.json) treats a plain assignment as mutating immutable state.
    const timing = { duration: 280, easing: Easing.out(Easing.cubic) };
    cardLift.set(withTiming(24, timing));
    cardOpacity.set(
      withTiming(0, timing, (finished) => {
        if (finished) runOnJS(goToNextScreen)();
      })
    );
  };

  // Already signed in on this phone: skip the login screen. While the stored
  // account is still being read, show only the background, not the sheet.
  if (signedIn) return <Redirect href={nextScreen} />;
  const loading = signedIn === undefined;

  return (
    <View className="flex-1 justify-end">
      <LinearGradient colors={['#DCE5DD', '#EFEBE2']} style={StyleSheet.absoluteFill} />
      <TopoBackdrop />
      <FlightPath />

      <View className="absolute left-0 right-0 top-[180px] items-center gap-[14px]">
        <LandfallLogo size={60} />
        <Text variant="h1" className="text-[30px] leading-[30px]">
          Landfall
        </Text>
      </View>

      {loading ? null : (
        <Animated.View style={sheetStyle}>
          {/* The sheet sits at 90% opacity over the gradient, as designed. */}
          <View className="gap-4 rounded-t-[32px] bg-background/90 px-6 pb-[46px] pt-7">
            <View className="gap-[5px]">
              <Text variant="h1">Welcome</Text>
              <Text variant="body" className="text-muted-foreground text-[14px]">
                Sign in with your Google account to continue to Landfall.
              </Text>
            </View>

            <Button size="block" disabled={busy} onPress={signIn} className="flex-row gap-[10px]">
              <AntDesign name="google" size={17} color={busy ? '#8A8D95' : '#FFFFFF'} />
              <Text>{busy ? 'Signing in…' : 'Continue with Google'}</Text>
            </Button>

            {error ? (
              <Text variant="bodySm" className="text-owed-strong text-center">
                {error}
              </Text>
            ) : null}
          </View>
        </Animated.View>
      )}
    </View>
  );
}
