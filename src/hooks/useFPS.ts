import { useEffect, useRef, useState, useCallback } from 'react';

export interface FPSData {
  fps: number;
  frameTime: number;
  minFrameTime: number;
  maxFrameTime: number;
  history: number[];
}

export function useFPS(historyLength = 60) {
  const [data, setData] = useState<FPSData>({
    fps: 0,
    frameTime: 0,
    minFrameTime: Infinity,
    maxFrameTime: 0,
    history: [],
  });

  const lastTimeRef = useRef<number>(performance.now());
  const framesRef = useRef<number>(0);
  const fpsAccumRef = useRef<number>(0);
  const historyRef = useRef<number[]>([]);
  const rafRef = useRef<number>();
  const lastUpdateRef = useRef<number>(performance.now());

  const tick = useCallback(() => {
    const now = performance.now();
    const delta = now - lastTimeRef.current;
    lastTimeRef.current = now;

    framesRef.current++;
    fpsAccumRef.current += delta;

    historyRef.current.push(delta);
    if (historyRef.current.length > historyLength) {
      historyRef.current.shift();
    }

    if (now - lastUpdateRef.current >= 250) {
      const fps = (framesRef.current / fpsAccumRef.current) * 1000;
      const avgFrameTime = historyRef.current.reduce((a, b) => a + b, 0) / historyRef.current.length;
      const minFT = Math.min(...historyRef.current);
      const maxFT = Math.max(...historyRef.current);

      setData({
        fps: Math.round(fps * 10) / 10,
        frameTime: Math.round(avgFrameTime * 100) / 100,
        minFrameTime: Math.round(minFT * 100) / 100,
        maxFrameTime: Math.round(maxFT * 100) / 100,
        history: [...historyRef.current],
      });

      framesRef.current = 0;
      fpsAccumRef.current = 0;
      lastUpdateRef.current = now;
    }

    rafRef.current = requestAnimationFrame(tick);
  }, [historyLength]);

  useEffect(() => {
    lastTimeRef.current = performance.now();
    lastUpdateRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [tick]);

  return data;
}
