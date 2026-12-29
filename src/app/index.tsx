import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { LandfallLogo } from '@/components/atoms/landfall-logo';
import { Text } from '@/components/atoms/text';
import { TopoBackdrop } from '@/components/atoms/topo-backdrop';
import { GoogleSignIn } from '@/components/organisms/account/google-sign-in';
import { useAuthUser } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useOnboardingSeen } from '@/lib/onboarding';
import { useColors } from '@/theme';

/** The dashed arc with a pin at each end, from the design's login artboard. */
function FlightPath() {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const height = (500 / 402) * width;
  return (
    <View className="absolute left-0 top-20" pointerEvents="none">
      <Svg width={width} height={height} viewBox="0 0 402 500">
        <Path
          d="M40 300 C 120 160, 250 150, 340 260"
          stroke={colors.transit}
          strokeWidth={2}
          strokeDasharray="6 7"
          fill="none"
        />
        <Circle cx={40} cy={300} r={7} fill={colors.place} />
        <Circle cx={340} cy={260} r={7} fill={colors.place} />
      </Svg>
    </View>
  );
}

/** Sign in. Someone already signed in goes straight to their events. */
export default function Login() {
  const t = useT();
  const colors = useColors();
  const signedIn = useAuthUser();
  const { seen } = useOnboardingSeen();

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

  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    // .set()/.get() rather than .value — the React Compiler (enabled in
    // app.json) treats a plain assignment as mutating immutable state.
    const timing = { duration: 280, easing: Easing.out(Easing.cubic) };
    cardLift.set(withTiming(24, timing));
    cardOpacity.set(
      withTiming(0, timing, (finished) => {
        if (finished) scheduleOnRN(goToNextScreen);
      })
    );
  };

  // Already signed in on this phone: skip the login screen. While the stored
  // account is still being read, show only the background, not the sheet.
  if (signedIn) return <Redirect href={nextScreen} />;
  const loading = signedIn === undefined;

  return (
    <View className="flex-1 justify-end">
      <LinearGradient colors={[colors.skyTop, colors.skyBottom]} style={StyleSheet.absoluteFill} />
      <TopoBackdrop />
      <FlightPath />

      <View className="absolute left-0 right-0 top-44 items-center gap-3.5">
        <LandfallLogo size={60} />
        <Text variant="page">Landfall</Text>
      </View>

      {loading ? null : (
        <Animated.View style={sheetStyle}>
          {/* The sheet sits at 90% opacity over the gradient, as designed. */}
          <View className="gap-4 rounded-t-5xl bg-background/90 px-6 pb-12 pt-7">
            <View className="gap-1.25">
              <Text variant="h1">{t('Welcome')}</Text>
              <Text variant="body" className="text-muted-foreground">
                {t('Sign in with your Google account to continue to Landfall.')}
              </Text>
            </View>

            <GoogleSignIn onSignedIn={leave} />
          </View>
        </Animated.View>
      )}
    </View>
  );
}
