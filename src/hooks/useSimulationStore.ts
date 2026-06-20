import { create } from 'zustand';

export interface SimulationParamsState {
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

  setGravity: (v: number) => void;
  setWindDirection: (v: number) => void;
  setWindSpeed: (v: number) => void;
  setParticleRadius: (v: number) => void;
  setCollisionStrength: (v: number) => void;
  setViscosity: (v: number) => void;
  setWaveAmplitude: (v: number) => void;
  setWaveFrequency: (v: number) => void;
  setParticleSize: (v: number) => void;
  setBloomIntensity: (v: number) => void;
  resetAll: () => void;
  applyPreset: (preset: PresetName) => void;
}

export type PresetName = 'calm' | 'storm' | 'whirlpool' | 'zeroG' | 'default';

type PresetParams = {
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
};

export const PRESETS: Record<PresetName, PresetParams> = {
  default: {
    gravity: 9.8,
    windDirection: 0,
    windSpeed: 15,
    particleRadius: 4,
    collisionStrength: 280,
    viscosity: 0.8,
    waveAmplitude: 1.2,
    waveFrequency: 8,
    particleSize: 3.5,
    bloomIntensity: 1.8,
  },
  calm: {
    gravity: 6,
    windDirection: 45,
    windSpeed: 8,
    particleRadius: 4.5,
    collisionStrength: 220,
    viscosity: 1.5,
    waveAmplitude: 0.6,
    waveFrequency: 5,
    particleSize: 4,
    bloomIntensity: 2.2,
  },
  storm: {
    gravity: 18,
    windDirection: 25,
    windSpeed: 80,
    particleRadius: 3,
    collisionStrength: 450,
    viscosity: 0.3,
    waveAmplitude: 4.5,
    waveFrequency: 15,
    particleSize: 2.8,
    bloomIntensity: 2.5,
  },
  whirlpool: {
    gravity: 2,
    windDirection: 270,
    windSpeed: 45,
    particleRadius: 3.5,
    collisionStrength: 350,
    viscosity: 0.5,
    waveAmplitude: 2.5,
    waveFrequency: 12,
    particleSize: 3.2,
    bloomIntensity: 2.0,
  },
  zeroG: {
    gravity: 0,
    windDirection: 180,
    windSpeed: 25,
    particleRadius: 5,
    collisionStrength: 180,
    viscosity: 0.2,
    waveAmplitude: 2.0,
    waveFrequency: 4,
    particleSize: 4.2,
    bloomIntensity: 2.4,
  },
};

const DEFAULTS = PRESETS.default;

export const useSimulationStore = create<SimulationParamsState>((set) => ({
  ...DEFAULTS,

  setGravity: (v) => set({ gravity: v }),
  setWindDirection: (v) => set({ windDirection: v }),
  setWindSpeed: (v) => set({ windSpeed: v }),
  setParticleRadius: (v) => set({ particleRadius: v }),
  setCollisionStrength: (v) => set({ collisionStrength: v }),
  setViscosity: (v) => set({ viscosity: v }),
  setWaveAmplitude: (v) => set({ waveAmplitude: v }),
  setWaveFrequency: (v) => set({ waveFrequency: v }),
  setParticleSize: (v) => set({ particleSize: v }),
  setBloomIntensity: (v) => set({ bloomIntensity: v }),

  resetAll: () => set({ ...DEFAULTS }),

  applyPreset: (preset) => set({ ...PRESETS[preset] }),
}));
