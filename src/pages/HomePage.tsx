import { useState } from 'react';
import { FluidCanvas } from '../components/FluidCanvas';
import { ControlPanel } from '../components/ControlPanel';
import { PerformanceMonitor } from '../components/PerformanceMonitor';
import { PageHeader } from '../components/PageHeader';
import { AlertTriangle, Download, ExternalLink } from 'lucide-react';

export function HomePage() {
  const [particleCount, setParticleCount] = useState(0);
  const [engineFPS, setEngineFPS] = useState<number | null>(null);
  const [engineFrameTime, setEngineFrameTime] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [webgpuUnsupported, setWebgpuUnsupported] = useState<string | null>(null);

  return (
    <div className="relative min-h-screen w-screen overflow-hidden bg-[#03050a] text-white font-sans">
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(0, 212, 255, 0.12) 0%, transparent 40%), radial-gradient(circle at 80% 80%, rgba(255, 0, 170, 0.10) 0%, transparent 40%), radial-gradient(circle at 50% 50%, rgba(120, 0, 255, 0.05) 0%, transparent 60%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.07] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          backgroundSize: '180px 180px',
        }}
      />

      <FluidCanvas
        onReady={(count) => setParticleCount(count)}
        onFPS={(fps, ft) => {
          setEngineFPS(fps);
          setEngineFrameTime(ft);
        }}
        onError={(msg) => setError(msg)}
        onWebGPUUnsupported={(msg) => setWebgpuUnsupported(msg)}
      />

      {particleCount > 0 && !error && !webgpuUnsupported && (
        <>
          <PerformanceMonitor
            particleCount={particleCount}
            extraFrameTime={engineFrameTime ?? undefined}
          />
          <ControlPanel />
          <PageHeader />
        </>
      )}

      {error && !webgpuUnsupported && (
        <ErrorOverlay
          title="渲染引擎异常"
          message={error}
          severity="error"
          onRetry={() => window.location.reload()}
        />
      )}

      {webgpuUnsupported && (
        <WebGPUUnsupportedOverlay message={webgpuUnsupported} />
      )}

      {!error && !webgpuUnsupported && particleCount === 0 && (
        <LoadingOverlay />
      )}
    </div>
  );
}

function LoadingOverlay() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050a]">
      <div className="flex flex-col items-center gap-5">
        <div className="relative w-20 h-20">
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-cyan-400 via-fuchsia-500 to-amber-400 animate-spin" style={{ animationDuration: '1.2s' }} />
          <div className="absolute inset-[3px] rounded-full bg-[#03050a]" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-4 h-4 rounded-full bg-gradient-to-br from-cyan-300 to-fuchsia-400 animate-pulse shadow-lg shadow-cyan-500/50" />
          </div>
        </div>
        <div className="text-center space-y-1">
          <div className="text-lg font-bold text-white tracking-wide">初始化 WebGPU 引擎</div>
          <div className="text-[11px] text-white/40 tracking-[0.2em] uppercase">
            正在编译着色器 · 创建计算管线
          </div>
        </div>
        <div className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-cyan-400/60 animate-bounce"
              style={{ animationDelay: `${i * 0.1}s` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface ErrorOverlayProps {
  title: string;
  message: string;
  severity?: 'error' | 'warning';
  onRetry?: () => void;
}

function ErrorOverlay({ title, message, severity = 'error', onRetry }: ErrorOverlayProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050a]/95 backdrop-blur-xl p-6">
      <div className="max-w-md w-full rounded-2xl bg-white/[0.04] ring-1 ring-white/10 shadow-2xl shadow-black/50 overflow-hidden">
        <div
          className={`p-5 border-b border-white/5 ${
            severity === 'error'
              ? 'bg-gradient-to-br from-rose-500/10 to-orange-500/10'
              : 'bg-gradient-to-br from-amber-500/10 to-yellow-500/10'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex-shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${
                severity === 'error'
                  ? 'bg-rose-500/15 ring-1 ring-rose-400/30 text-rose-300'
                  : 'bg-amber-500/15 ring-1 ring-amber-400/30 text-amber-300'
              }`}
            >
              <AlertTriangle size={22} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">{title}</h3>
              <p className="text-xs text-white/55 mt-1 leading-relaxed">{message}</p>
            </div>
          </div>
        </div>
        <div className="p-4 flex gap-2.5 justify-end">
          {onRetry && (
            <button
              onClick={onRetry}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 transition-all hover:scale-[1.02] active:scale-95"
            >
              重新加载
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function WebGPUUnsupportedOverlay({ message }: { message: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03050a] p-6">
      <div className="max-w-lg w-full rounded-3xl bg-white/[0.04] ring-1 ring-white/10 shadow-2xl overflow-hidden">
        <div className="p-8 bg-gradient-to-br from-amber-500/10 via-rose-500/5 to-fuchsia-500/10 border-b border-white/5">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/20 to-rose-400/20 ring-1 ring-amber-300/40 flex items-center justify-center text-amber-300">
              <AlertTriangle size={28} strokeWidth={2} />
            </div>
            <div>
              <h3 className="text-xl font-black text-white tracking-tight">
                浏览器不支持 WebGPU
              </h3>
              <p className="text-[12px] text-white/50 mt-1.5 leading-relaxed">{message}</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-3">
          <div className="text-[11px] font-bold text-white/40 uppercase tracking-[0.15em] mb-2 px-1">
            推荐浏览器（任选其一）
          </div>
          {[
            {
              name: 'Google Chrome',
              version: '113 或更高版本',
              url: 'https://www.google.com/chrome/',
              color: 'from-red-400 to-yellow-400',
              icon: '🔴🟡🟢🔵',
            },
            {
              name: 'Microsoft Edge',
              version: '113 或更高版本',
              url: 'https://www.microsoft.com/edge',
              color: 'from-cyan-400 to-blue-500',
              icon: '💙💚',
            },
            {
              name: 'Apple Safari',
              version: 'macOS 14.4+ / iOS 17.4+',
              url: 'https://www.apple.com/safari/',
              color: 'from-blue-400 to-indigo-500',
              icon: '🧭',
            },
          ].map((b) => (
            <a
              key={b.name}
              href={b.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3.5 rounded-2xl bg-white/[0.035] hover:bg-white/[0.07] ring-1 ring-white/10 hover:ring-cyan-400/30 transition-all group"
            >
              <div className="text-2xl">{b.icon}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <div className="text-sm font-bold text-white group-hover:text-cyan-200">
                    {b.name}
                  </div>
                  <div
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-gradient-to-r ${b.color} bg-clip-text text-transparent ring-1 ring-white/10`}
                  >
                    推荐
                  </div>
                </div>
                <div className="text-[11px] text-white/40 mt-0.5">{b.version}</div>
              </div>
              <ExternalLink
                size={14}
                className="text-white/30 group-hover:text-cyan-300 group-hover:translate-x-0.5 transition-all flex-shrink-0"
              />
            </a>
          ))}
        </div>

        <div className="px-6 pb-6">
          <div className="p-3.5 rounded-xl bg-cyan-500/[0.06] ring-1 ring-cyan-400/15">
            <div className="flex gap-2.5 text-[11px] leading-relaxed">
              <Download size={14} className="text-cyan-300 flex-shrink-0 mt-0.5" />
              <div className="text-white/55">
                <span className="text-cyan-300 font-semibold">提示：</span>
                请确认已在浏览器设置中启用「硬件加速」，并更新显卡驱动到最新版本。
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
