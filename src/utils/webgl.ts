let cachedWebGLSupport: boolean | null = null;

/**
 * Safely checks whether WebGL is available in the current browser environment.
 * Always returns `false` during SSR or when 3D APIs are disabled (e.g., Googlebot
 * or Chrome launched with `--disable-3d-apis`).
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  if (cachedWebGLSupport !== null) {
    return cachedWebGLSupport;
  }

  try {
    const canvas = document.createElement('canvas');
    if (!canvas || typeof canvas.getContext !== 'function') {
      cachedWebGLSupport = false;
      return false;
    }

    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');

    if (!gl || (typeof (gl as WebGLRenderingContext).isContextLost === 'function' && (gl as WebGLRenderingContext).isContextLost())) {
      cachedWebGLSupport = false;
      return false;
    }

    // Release the temporary probe context cleanly so we do not consume a WebGL slot
    try {
      const loseExt = (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context');
      loseExt?.loseContext();
    } catch {
      // Ignore cleanup errors on probe canvas
    }

    cachedWebGLSupport = true;
    return true;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}
