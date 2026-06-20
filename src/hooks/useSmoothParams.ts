import { useEffect, useRef, useState, useCallback } from 'react';
import { useSimulationStore } from './useSimulationStore';

export interface SmoothedParams {
  gravity: number;
  windDirection: number;
  windSpeed: number;
  particleRadius: number;
  collisionStrength: number;
  viscosity: number;
  waveAmplitude: number;
  waveFrequency: number;
  particleSize: number;
  bloomIntensity: number;
}

interface SmoothingConfig {
  speed: number;
}

const DEFAULT_CONFIG: SmoothingConfig = {
  speed: 3.5,
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + 540) % 360) - 180;
  return a + diff * t;
}

export function useSmoothParams(config: Partial<SmoothingConfig> = {}) {
  const { speed } = { ...DEFAULT_CONFIG, ...config };
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const targetGravity = useSimulationStore((s) => s.gravity);
  const targetWindDirection = useSimulationStore((s) => s.windDirection);
  const targetWindSpeed = useSimulationStore((s) => s.windSpeed);
  const targetParticleRadius = useSimulationStore((s) => s.particleRadius);
  const targetCollisionStrength = useSimulationStore((s) => s.collisionStrength);
  const targetViscosity = useSimulationStore((s) => s.viscosity);
  const targetWaveAmplitude = useSimulationStore((s) => s.waveAmplitude);
  const targetWaveFrequency = useSimulationStore((s) => s.waveFrequency);
  const targetParticleSize = useSimulationStore((s) => s.particleSize);
  const targetBloomIntensity = useSimulationStore((s) => s.bloomIntensity);

  const smoothedRef = useRef<SmoothedParams>({
    gravity: targetGravity,
    windDirection: targetWindDirection,
    windSpeed: targetWindSpeed,
    particleRadius: targetParticleRadius,
    collisionStrength: targetCollisionStrength,
    viscosity: targetViscosity,
    waveAmplitude: targetWaveAmplitude,
    waveFrequency: targetWaveFrequency,
    particleSize: targetParticleSize,
    bloomIntensity: targetBloomIntensity,
  });

  const targetRef = useRef<SmoothedParams>(smoothedRef.current);

  targetRef.current = {
    gravity: targetGravity,
    windDirection: targetWindDirection,
    windSpeed: targetWindSpeed,
    particleRadius: targetParticleRadius,
    collisionStrength: targetCollisionStrength,
    viscosity: targetViscosity,
    waveAmplitude: targetWaveAmplitude,
    waveFrequency: targetWaveFrequency,
    particleSize: targetParticleSize,
    bloomIntensity: targetBloomIntensity,
  };

  const [, setTick] = useState(0);
  const rafRef = useRef<number>();
  const lastTimeRef = useRef<number>(performance.now());

  const tick = useCallback(() => {
    const now = performance.now();
    const dt = Math.min((now - lastTimeRef.current) / 1000, 0.1);
    lastTimeRef.current = now;

    const cur = smoothedRef.current;
    const tgt = targetRef.current;
    const alpha = 1 - Math.exp(-speedRef.current * dt);

    cur.gravity = lerp(cur.gravity, tgt.gravity, alpha);
    cur.windDirection = lerpAngle(cur.windDirection, tgt.windDirection, alpha);
    cur.windSpeed = lerp(cur.windSpeed, tgt.windSpeed, alpha);
    cur.particleRadius = lerp(cur.particleRadius, tgt.particleRadius, alpha);
    cur.collisionStrength = lerp(cur.collisionStrength, tgt.collisionStrength, alpha);
    cur.viscosity = lerp(cur.viscosity, tgt.viscosity, alpha);
    cur.waveAmplitude = lerp(cur.waveAmplitude, tgt.waveAmplitude, alpha);
    cur.waveFrequency = lerp(cur.waveFrequency, tgt.waveFrequency, alpha);
    cur.particleSize = lerp(cur.particleSize, tgt.particleSize, alpha);
    cur.bloomIntensity = lerp(cur.bloomIntensity, tgt.bloomIntensity, alpha);

    setTick((n) => (n + 1) % 1000000);
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [tick]);

  const resetImmediate = useCallback(() => {
    const defaults = useSimulationStore.getState();
    smoothedRef.current = {
      gravity: defaults.gravity,
      windDirection: defaults.windDirection,
      windSpeed: defaults.windSpeed,
      particleRadius: defaults.particleRadius,
      collisionStrength: defaults.collisionStrength,
      viscosity: defaults.viscosity,
      waveAmplitude: defaults.waveAmplitude,
      waveFrequency: defaults.waveFrequency,
      particleSize: defaults.particleSize,
      bloomIntensity: defaults.bloomIntensity,
    };
    setTick((n) => (n + 1) % 1000000);
  }, []);

  return {
    params: smoothedRef.current,
    resetImmediate,
  };
}
