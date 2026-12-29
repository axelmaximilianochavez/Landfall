import { Component, type ErrorInfo, type ReactNode } from 'react';

import { logError } from '@/lib/error';

export type Fallback = (error: Error, retry: () => void) => ReactNode;

type Props = {
  /** Where it is, for the log: 'timeline', 'weather'. */
  name: string;
  /** What to show instead. `retry` draws the children again. */
  fallback: Fallback;
  /** Runs before the children are drawn: the first time, and on each retry. */
  onStart?: () => void;
  children: ReactNode;
};

/**
 * Catches an error while its children draw, so the rest of the app goes on.
 * It has to be a class: React has no hook for this. It does not see errors in
 * a tap or in a promise; those need their own try/catch.
 *
 * Most places want one of these, which use it: PartBoundary for a part of a
 * screen, LoadBoundary for something from the internet.
 */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  constructor(props: Props) {
    super(props);
    props.onStart?.();
  }

  componentDidCatch(error: Error, { componentStack }: ErrorInfo) {
    logError(error, this.props.name, componentStack);
  }

  retry = () => {
    this.props.onStart?.();
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    return error ? this.props.fallback(error, this.retry) : this.props.children;
  }
}
