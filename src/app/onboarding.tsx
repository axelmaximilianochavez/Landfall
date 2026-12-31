import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, type ScrollViewInstance, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/atoms/button';
import { InkStatusBar } from '@/components/atoms/ink-status-bar';
import { LandfallLogo } from '@/components/atoms/landfall-logo';
import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';
import { useT, type Label } from '@/lib/i18n';
import { useOnboardingSeen } from '@/lib/onboarding';
import { cn } from '@/lib/utils';

/** `text` is the same in every language, `label` is translated. */
type Row = { color: string } & ({ text: string } | { label: Label });
type Slide = { title: Label; body: Label; rows: Row[] };

/**
 * Three cards, shown once for a first-time user between signing in and the
 * events list. Copy for the timeline card is verbatim from the design canvas;
 * the other two follow its voice.
 */
const SLIDES: Slide[] = [
  {
    title: 'One timeline, however many countries.',
    body: "Flights, trains, hotels and the places you saved, in the order you'll reach them. Every point opens in Maps in one tap.",
    rows: [
      { color: 'bg-transit', text: '10:45 · NRT → ICN' },
      { color: 'bg-stay', text: '16:00 · Nest Hotel' },
      { color: 'bg-place', text: '13:00 · Gwangjang Mkt' },
    ],
  },
  {
    title: 'The whole group, on the same page.',
    body: 'Invite the people coming with you. Anyone can add an item or log what they spent, and it shows up for the rest straight away.',
    rows: [
      { color: 'bg-ink-foreground', label: 'You · created the event' },
      { color: 'bg-transit', label: 'Yuki · added 2 stays' },
      { color: 'bg-stay', label: 'Sam · logged ¥4,200' },
    ],
  },
  {
    title: 'Split as you go, settle once.',
    body: 'Log spend in whatever currency you paid in. Landfall tracks who owes whom and clears it all in as few transfers as possible.',
    rows: [
      { color: 'bg-settled', label: 'Event total · $990.40' },
      { color: 'bg-transit', label: 'Your share · $339.80' },
      { color: 'bg-place', label: 'Settle up · 2 transfers' },
    ],
  },
];

export default function Onboarding() {
  const t = useT();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const { markSeen } = useOnboardingSeen();

  const finish = async () => {
    await markSeen();
    router.replace('/dashboard');
  };

  const next = () => {
    if (index >= SLIDES.length - 1) return void finish();
    const target = index + 1;
    setIndex(target);
    scroller.current?.scrollTo({ x: target * width, animated: true });
  };

  return (
    <View className="flex-1 bg-ink">
      <InkStatusBar />
      <SafeAreaView edges={['top', 'bottom']} className="flex-1">
        <View className="flex-row items-center justify-between px-6 pt-6">
          <LandfallLogo size={34} tone="bone" />
          <TextButton className="font-body-medium text-ink-muted" onPress={finish}>
            {t('Skip')}
          </TextButton>
        </View>

        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}
          className="flex-1"
        >
          {SLIDES.map((slide) => (
            <SlideView key={slide.title} slide={slide} width={width} />
          ))}
        </ScrollView>

        <View className="gap-5 px-6 pb-6">
          <View className="flex-row justify-center gap-1.5">
            {SLIDES.map((slide, i) => (
              <View
                key={slide.title}
                className={cn(
                  'h-1.75 rounded-full',
                  i === index ? 'bg-ink-foreground w-5.5' : 'w-1.75 bg-ink-foreground/30'
                )}
              />
            ))}
          </View>
          <Button variant="onInk" size="block" onPress={next}>
            <Text>{index === SLIDES.length - 1 ? t('Get started') : t('Continue')}</Text>
          </Button>
        </View>
      </SafeAreaView>
    </View>
  );
}

function SlideView({ slide, width }: { slide: Slide; width: number }) {
  const t = useT();
  return (
    <View style={{ width }} className="gap-7 px-6 pt-8">
      <View className="gap-3.5">
        <Text variant="hero" className="text-ink-foreground">
          {t(slide.title)}
        </Text>
        <Text variant="body" className="text-ink-muted">
          {t(slide.body)}
        </Text>
      </View>

      <View className="bg-ink-foreground/7 gap-3 rounded-2xl p-4">
        {slide.rows.map((row) => (
          <View key={row.color} className="flex-row items-center gap-3">
            <View className={cn('h-2 w-2 rounded-full', row.color)} />
            <Text variant="monoMd" className="text-ink-foreground">
              {'label' in row ? t(row.label) : row.text}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
