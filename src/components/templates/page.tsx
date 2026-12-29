import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/molecules/page-header';
import { cn } from '@/lib/utils';

/** A page to read: a back button, its name, and what is in it. */
export function Page({
  title,
  fallback,
  contentClassName,
  children,
}: {
  title: string;
  /** Where back goes when there is nothing to go back to. */
  fallback: Href;
  contentClassName?: string;
  children: ReactNode;
}) {
  return (
    <SafeAreaView edges={['top']} className="bg-background flex-1">
      <PageHeader title={title} fallback={fallback} />
      <ScrollView contentContainerClassName={cn('gap-5.5 px-5 pb-10 pt-1', contentClassName)}>{children}</ScrollView>
    </SafeAreaView>
  );
}
