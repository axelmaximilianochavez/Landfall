import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { Suspense, type ReactNode } from 'react';

import { ErrorBoundary, type Fallback } from '@/components/molecules/error-boundary';

/**
 * Goes around a component that reads the internet with a `useSuspenseQuery`
 * hook (api/). That component only has to draw the answer: waiting and
 * failing are handled here.
 */
export function LoadBoundary({
  name,
  skeleton,
  failed,
  children,
}: {
  /** Where it is, for the log. */
  name: string;
  /** While it loads. */
  skeleton: ReactNode;
  /** When it could not load. `retry` asks again. */
  failed: Fallback;
  children: ReactNode;
}) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        // Without the reset, TanStack shows the failure of an earlier visit and does not ask again.
        <ErrorBoundary name={name} fallback={failed} onStart={reset}>
          <Suspense fallback={skeleton}>{children}</Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
