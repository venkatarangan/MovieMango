import { Component, type ReactNode } from 'react';

/**
 * Keeps one broken section from taking the whole page down: if a child throws while rendering,
 * the fallback (nothing, by default) is shown instead. Wrap every optional section in it.
 */
export default class SafeBoundary extends Component<{ children: ReactNode; fallback?: ReactNode; name?: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (import.meta.env.DEV) console.warn(`[${this.props.name ?? 'section'}]`, error);
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
