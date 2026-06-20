import { useFPS } from '../hooks/useFPS';
import { Cpu, Layers, Timer, Activity } from 'lucide-react';

interface PerformanceMonitorProps {
  particleCount: number;
  extraFrameTime?: number;
}

export function PerformanceMonitor({ particleCount, extraFrameTime }: PerformanceMonitorProps) {
  const fpsData = useFPS(60);
  const history = fpsData.history;

  const avgFT = extraFrameTime ?? fpsData.frameTime;
  const fps = extraFrameTime ? 1000 / extraFrameTime : fpsData.fps;

  const getFPSColor = (v: number) => {
    if (v >= 55) return 'text-emerald-300';
    if (v >= 40) return 'text-amber-300';
    return 'text-rose-300';
  };
  const getFPSSparkline = (v: number) => {
    if (v >= 55) return '#34d399';
    if (v >= 40) return '#fbbf24';
    return '#fb7185';
  };

  const sparklineWidth = 110;
  const sparklineHeight = 28;
  const maxFT = 25;
  const points = history
    .map((ft, i) => {
      const x = (i / Math.max(history.length - 1, 1)) * sparklineWidth;
      const y = sparklineHeight - Math.min(ft / maxFT, 1) * sparklineHeight;
      return `${x},${y}`;
    })
    .join(' ');

  const gridLines = [0.25, 0.5, 0.75];

  return (
    <div className="fixed top-4 left-4 z-30 w-[260px] rounded-2xl bg-white/[0.04] backdrop-blur-2xl ring-1 ring-white/10 shadow-2xl shadow-black/40 overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between bg-gradient-to-br from-emerald-500/[0.06] to-cyan-500/[0.06]">
        <div className="flex items-center gap-2">
          <Activity size={14} className="text-emerald-300" />
          <h3 className="text-[12px] font-bold text-white tracking-tight">性能监控</h3>
        </div>
        <div
          className={`text-[19px] font-black leading-none tabular-nums ${getFPSColor(fps)}`}
        >
          {fps.toFixed(fps >= 100 ? 0 : 1)}
          <span className="text-[10px] font-medium text-white/40 ml-0.5">FPS</span>
        </div>
      </div>

      <div className="p-4 space-y-3.5">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1 text-[10px] text-white/50">
              <Timer size={11} />
              帧耗时
            </div>
            <div className="text-[11px] font-bold text-white tabular-nums">
              {avgFT.toFixed(2)}
              <span className="text-white/40 font-normal ml-0.5">ms</span>
            </div>
          </div>
          <div className="relative rounded-lg overflow-hidden bg-black/30 ring-1 ring-white/5">
            <svg
              width="100%"
              height={sparklineHeight}
              viewBox={`0 0 ${sparklineWidth} ${sparklineHeight}`}
              preserveAspectRatio="none"
              className="block"
            >
              {gridLines.map((g, i) => (
                <line
                  key={i}
                  x1={0}
                  y1={g * sparklineHeight}
                  x2={sparklineWidth}
                  y2={g * sparklineHeight}
                  stroke="rgba(255,255,255,0.04)"
                  strokeDasharray="2 2"
                />
              ))}
              <polyline
                fill="none"
                stroke={getFPSSparkline(fps)}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
                opacity="0.9"
              />
              {history.length > 0 && (
                <polyline
                  fill={`${getFPSSparkline(fps)}18`}
                  stroke="none"
                  points={`0,${sparklineHeight} ${points} ${sparklineWidth},${sparklineHeight}`}
                />
              )}
            </svg>
            <div className="absolute top-1 left-1 text-[9px] text-white/30 tabular-nums">
              16.6ms
            </div>
          </div>
          <div className="flex justify-between text-[9px] text-white/25 mt-0.5 px-0.5 tabular-nums">
            <span>min {fpsData.minFrameTime.toFixed(1)}ms</span>
            <span>max {fpsData.maxFrameTime.toFixed(1)}ms</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-white/[0.035] ring-1 ring-white/5 p-2.5">
            <div className="flex items-center gap-1 text-[9px] text-white/45 mb-1">
              <Layers size={10} />
              粒子总数
            </div>
            <div className="text-[15px] font-black text-white tabular-nums leading-none">
              {(particleCount / 1000).toFixed(particleCount >= 10000 ? 0 : 1)}
              <span className="text-[10px] font-medium text-cyan-300 ml-0.5">K</span>
            </div>
          </div>
          <div className="rounded-xl bg-white/[0.035] ring-1 ring-white/5 p-2.5">
            <div className="flex items-center gap-1 text-[9px] text-white/45 mb-1">
              <Cpu size={10} />
              架构
            </div>
            <div className="text-[12px] font-black text-white leading-none pt-0.5">
              WebGPU
              <span className="block text-[9px] font-medium text-fuchsia-300 mt-0.5">
                Compute Shader
              </span>
            </div>
          </div>
        </div>

        <div className="h-1 rounded-full bg-white/5 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              fps >= 55
                ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                : fps >= 40
                ? 'bg-gradient-to-r from-amber-400 to-yellow-400'
                : 'bg-gradient-to-r from-rose-400 to-pink-400'
            }`}
            style={{ width: `${Math.min((fps / 60) * 100, 100)}%` }}
          />
        </div>
        <div className="text-center text-[9px] text-white/35 -mt-2">
          实时渲染效率 {Math.round(Math.min(fps / 60, 1) * 100)}%
        </div>
      </div>
    </div>
  );
}
