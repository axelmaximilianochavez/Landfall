import '../global.css';

import { Caveat_500Medium } from '@expo-google-fonts/caveat/500Medium';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, type ComponentProps } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { queryClient } from '@/api/query-client';
import { ErrorBoundary } from '@/components/molecules/error-boundary';
import { SaveProblem } from '@/components/molecules/save-problem';
import { FriendAlerts } from '@/components/organisms/account/friend-alerts';
import { Reminders } from '@/components/organisms/account/reminders';
import { BrokenScreen } from '@/components/templates/broken-screen';
import { useDatabaseInspector, useDatabaseMigrations } from '@/db';
import { useSync } from '@/db/sync';
import { useSavedLanguage } from '@/lib/i18n';
import { loadProfile } from '@/lib/profile';
import { useColors, useSavedTheme } from '@/theme';

// Hold the splash screen until both the fonts and the schema are ready, so the
// first frame is never unstyled text.
SplashScreen.preventAutoHideAsync().catch(() => {});

/** The last net: an error that nothing below it caught. */
export default function RootLayout() {
  return (
    <ErrorBoundary name="app" fallback={(error) => <BrokenApp error={error} />}>
      <App />
    </ErrorBoundary>
  );
}

/** The app may break before it is ready, so this does not count on anything App does. */
function BrokenApp({ error }: { error: Error }) {
  useSavedLanguage();
  useSavedTheme();
  // Else the splash screen stays for ever.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <>
      <StatusBar style="auto" />
      <BrokenScreen error={error} />
    </>
  );
}

/** Each screen has its own net, so you can go back from a broken one. */
const screenLayout: ComponentProps<typeof Stack>['screenLayout'] = ({ route, children }) => (
  <ErrorBoundary
    name={route.name}
    fallback={(error, retry) => (
      <BrokenScreen error={error} back={route.name !== 'dashboard'} onRetry={retry} />
    )}
  >
    {children}
  </ErrorBoundary>
);

function App() {
  const { success, error } = useDatabaseMigrations();

  // Dev-only: lets Drizzle Studio browse the on-device database.
  useDatabaseInspector();

  // Shares events with the server once the tables exist. Does nothing until you sign in.
  useSync(success);

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    JetBrainsMono_500Medium,
    Caveat_500Medium,
  });

  // Read it now, so the Account tab has your details the moment it opens.
  useEffect(() => {
    loadProfile();
  }, []);

  const languageReady = useSavedLanguage();
  const themeReady = useSavedTheme();
  const ready = languageReady && themeReady && (fontsLoaded || !!fontError) && (success || !!error);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  // The window behind the screens, so no other colour flashes between them.
  const { background } = useColors();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(background).catch(() => {});
  }, [background]);

  if (!ready) return null;
  // Nothing works without the database.
  if (error) throw error;

  // Order matters: expo-router places explicitly declared screens FIRST, and
  // React Navigation treats the first screen as the initial route.
  // The root view lets swipe gestures work anywhere (expense list rows).
  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar style="auto" />
        {/* After migrations, since it reads the itinerary. Nobody sees these two, so they break in silence. */}
        <ErrorBoundary name="reminders" fallback={() => null}>
          <Reminders />
        </ErrorBoundary>
        <ErrorBoundary name="friend alerts" fallback={() => null}>
          <FriendAlerts />
        </ErrorBoundary>
        <Stack screenLayout={screenLayout} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          <Stack.Screen name="dashboard" options={{ animation: 'fade' }} />
          <Stack.Screen name="inbox" />
          <Stack.Screen name="trip/[id]/index" />
          <Stack.Screen name="trip/[id]/details" />
          <Stack.Screen name="trip/[id]/destinations" />
          <Stack.Screen name="trip/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="trip/[id]/add" options={{ presentation: 'modal' }} />
          <Stack.Screen name="trip/[id]/item/[itemId]" />
          <Stack.Screen name="trip/[id]/edit/[itemId]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="trip/[id]/expense/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="trip/[id]/expense/[expenseId]" />
          <Stack.Screen name="trip/[id]/expense/edit/[expenseId]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="trip/[id]/settle" options={{ presentation: 'modal' }} />
          <Stack.Screen name="join" options={{ presentation: 'modal' }} />
          <Stack.Screen name="j/[code]" />
        </Stack>
        <SaveProblem />
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}
