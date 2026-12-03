import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Shows `fallback` instead of the children when one of them throws while rendering. */
export default class ErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(error, info.componentStack); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
