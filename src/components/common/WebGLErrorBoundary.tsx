import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface WebGLErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
  name?: string;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

/**
 * Isolates runtime rendering errors in WebGL / 3D canvas components so that
 * GPU failures, missing WebGL contexts, or shader errors never crash the page.
 */
export class WebGLErrorBoundary extends Component<
  WebGLErrorBoundaryProps,
  WebGLErrorBoundaryState
> {
  state: WebGLErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn(
      `[WebGLErrorBoundary${this.props.name ? `:${this.props.name}` : ''}] Falling back after WebGL error:`,
      error,
      info.componentStack
    );
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
