import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { Component, Suspense, type ReactNode } from 'react';

type Failed = (error: Error, retry: () => void) => ReactNode;

/**
 * Goes around a component that reads the internet with a `useSuspenseQuery`
 * hook (api/). That component only has to draw the answer: waiting and
 * failing are handled here.
 */
export function LoadBoundary({
  skeleton,
  failed,
  children,
}: {
  /** While it loads. */
  skeleton: ReactNode;
  /** When it could not load. `retry` asks again. */
  failed: Failed;
  children: ReactNode;
}) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <CatchError reset={reset} failed={failed}>
          <Suspense fallback={skeleton}>{children}</Suspense>
        </CatchError>
      )}
    </QueryErrorResetBoundary>
  );
}

type CatchProps = { reset: () => void; failed: Failed; children: ReactNode };

/** React only catches errors in a class. */
class CatchError extends Component<CatchProps, { error: Error | null }> {
  state = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  constructor(props: CatchProps) {
    super(props);
    // Else TanStack shows the failure of an earlier visit, and does not ask again.
    props.reset();
  }

  retry = () => {
    this.props.reset();
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    return error ? this.props.failed(error, this.retry) : this.props.children;
  }
}
