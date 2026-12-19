"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

export function isWebGLSupported(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

type Props = {
  children: ReactNode;
  onFallback: (reason: string) => void;
};

type State = {
  failed: boolean;
};

export class WebGLErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    this.props.onFallback(error.message || "3D renderer encountered a WebGL error");
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}
