import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FooterBar } from '@/components/molecules/footer-bar';
import { cn } from '@/lib/utils';

/** A screen you fill in: it scrolls, stays above the keyboard, and keeps its main buttons in view. */
export function FormScreen({
  header,
  footer,
  contentClassName,
  children,
}: {
  /** Stays in place above the part that scrolls. */
  header?: ReactNode;
  /** The main buttons. */
  footer?: ReactNode;
  contentClassName?: string;
  children: ReactNode;
}) {
  return (
    <SafeAreaView edges={['top', 'bottom']} className="bg-background flex-1">
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        {header}
        <ScrollView
          contentContainerClassName={cn('gap-5 px-5 pb-5 pt-4', contentClassName)}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {footer ? <FooterBar>{footer}</FooterBar> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
