import { useEffect, useRef } from 'react';
import { WebGPURenderer } from '../engine/WebGPURenderer';
import { useSmoothParams } from '../hooks/useSmoothParams';

interface FluidCanvasProps {
  onReady?: (particleCount: number) => void;
  onFPS?: (fps: number, frameTime: number) => void;
  onError?: (message: string) => void;
  onWebGPUUnsupported?: (message: string) => void;
}

export function FluidCanvas({ onReady, onFPS, onError, onWebGPUUnsupported }: FluidCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<WebGPURenderer | null>(null);

  const { params } = useSmoothParams({ speed: 3.5 });

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const renderer = new WebGPURenderer(canvas, {
      onFPS,
      onError: (msg) => {
        onError?.(msg);
      },
    });
    rendererRef.current = renderer;

    let cancelled = false;

    (async () => {
      const ok = await renderer.init();
      if (cancelled) {
        renderer.destroy();
        return;
      }
      if (!ok) {
        onWebGPUUnsupported?.('浏览器不支持 WebGPU 或硬件加速不可用');
        return;
      }
      onReady?.(renderer.particleCount);
      renderer.start();
    })();

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const x = (e.clientX - rect.left) * dpr;
      const y = (e.clientY - rect.top) * dpr;
      renderer.setMousePosition(x, y);
    };
    const handleMouseEnter = () => renderer.setMouseActive(true);
    const handleMouseLeave = () => renderer.setMouseActive(false);
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const x = (e.touches[0].clientX - rect.left) * dpr;
      const y = (e.touches[0].clientY - rect.top) * dpr;
      renderer.setMousePosition(x, y);
      renderer.setMouseActive(true);
    };
    const handleTouchEnd = () => renderer.setMouseActive(false);

    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseenter', handleMouseEnter);
    canvas.addEventListener('mouseleave', handleMouseLeave);
    canvas.addEventListener('touchmove', handleTouchMove, { passive: true });
    canvas.addEventListener('touchend', handleTouchEnd);

    return () => {
      cancelled = true;
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mouseenter', handleMouseEnter);
      canvas.removeEventListener('mouseleave', handleMouseLeave);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      renderer.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const r = rendererRef.current;
    if (!r) return;
    r.updateState({
      gravity: params.gravity,
      particleRadius: params.particleRadius,
      collisionStrength: params.collisionStrength,
      viscosity: params.viscosity,
      waveAmplitude: params.waveAmplitude,
      waveFrequency: params.waveFrequency,
      particleSize: params.particleSize,
      bloomIntensity: params.bloomIntensity,
    });
    r.updateWind(params.windDirection, params.windSpeed);
  }, [
    params.gravity,
    params.windDirection,
    params.windSpeed,
    params.particleRadius,
    params.collisionStrength,
    params.viscosity,
    params.waveAmplitude,
    params.waveFrequency,
    params.particleSize,
    params.bloomIntensity,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full block touch-none"
      style={{
        background:
          'radial-gradient(ellipse at 50% 30%, #0f1525 0%, #06080f 70%, #03050a 100%)',
      }}
    />
  );
}
