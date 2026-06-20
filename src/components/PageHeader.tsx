import { Wand2 } from 'lucide-react';

export function PageHeader() {
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none select-none">
      <div className="relative">
        <div className="absolute -inset-8 bg-gradient-to-r from-cyan-500/0 via-cyan-500/15 to-fuchsia-500/15 blur-3xl rounded-full opacity-60" />
        <div className="relative flex flex-col items-center">
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-400 to-fuchsia-500 shadow-lg shadow-cyan-500/30">
              <Wand2 size={14} className="text-[#0a0e1a]" strokeWidth={2.5} />
            </div>
            <h1
              className="text-[26px] font-black tracking-tight leading-none"
              style={{
                backgroundImage:
                  'linear-gradient(135deg, #67e8f9 0%, #a5f3fc 25%, #e879f9 70%, #f0abfc 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Fluid Dynamics
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-cyan-400/10 ring-1 ring-cyan-400/30 text-[10px] font-bold text-cyan-300 tracking-wider uppercase">
              WebGPU
            </span>
            <span className="px-2 py-0.5 rounded-md bg-fuchsia-400/10 ring-1 ring-fuchsia-400/30 text-[10px] font-bold text-fuchsia-300 tracking-wider uppercase">
              100K Particles
            </span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-400/10 ring-1 ring-emerald-400/30 text-[10px] font-bold text-emerald-300 tracking-wider uppercase">
              Real-time
            </span>
          </div>
          <p className="text-[11px] text-white/35 mt-2 tracking-wide">
            基于计算着色器的流体粒子物理模拟 · 移动鼠标产生扰动场
          </p>
        </div>
      </div>
    </div>
  );
}
