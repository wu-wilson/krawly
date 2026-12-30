import { useEffect, useRef } from 'react';

export interface CanvasSize {
  width: number;
  height: number;
  dpr: number;
}

export const useCanvasSurface = (
  containerRef: React.RefObject<HTMLElement | null>,
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  repaint: (size: CanvasSize) => void,
): void => {
  const repaintRef = useRef(repaint);

  useEffect(() => {
    repaintRef.current = repaint;
  }, [repaint]);

  useEffect(() => {
    const wrapper = containerRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    let size: CanvasSize = { width: 0, height: 0, dpr: 0 };
    const measure = () => {
      const box = wrapper.getBoundingClientRect();
      const next = { width: box.width, height: box.height, dpr: window.devicePixelRatio };
      if (next.width !== size.width || next.height !== size.height || next.dpr !== size.dpr) {
        size = next;
        canvas.width = Math.round(next.width * next.dpr);
        canvas.height = Math.round(next.height * next.dpr);
      }
      repaintRef.current(size);
    };

    let density: MediaQueryList | null = null;
    const watchDensity = () => {
      density?.removeEventListener('change', handleDensity);
      density = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      density.addEventListener('change', handleDensity);
    };
    const handleDensity = () => {
      watchDensity();
      measure();
    };

    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    watchDensity();
    canvas.addEventListener('contextrestored', measure);

    let cancelled = false;
    const repaintLabels = () => {
      if (!cancelled && size.width > 0) repaintRef.current(size);
    };
    document.fonts.ready.then(() => {
      for (const { loaded } of document.fonts) loaded.then(repaintLabels, repaintLabels);
    });

    return () => {
      cancelled = true;
      observer.disconnect();
      density?.removeEventListener('change', handleDensity);
      canvas.removeEventListener('contextrestored', measure);
    };
  }, [containerRef, canvasRef]);
};
