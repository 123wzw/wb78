import { useSimulationStore, PresetName, PRESETS } from '../hooks/useSimulationStore';
import { RotateCcw, Wind, Gauge, Droplets, Sparkles, Navigation, Maximize2 } from 'lucide-react';
import { useState } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
  icon?: React.ReactNode;
  accent?: string;
  displayTransform?: (v: number) => string;
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
  icon,
  accent = 'from-cyan-400 to-fuchsia-500',
  displayTransform,
}: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;
  const display = displayTransform ? displayTransform(value) : value.toFixed(step < 1 ? 2 : 0);

  return (
    <div className="space-y-2 group">
      <div className="flex items-center justify-between text-[11px]">
        <div className="flex items-center gap-1.5 text-white/70 font-medium tracking-wide">
          {icon && <span className="text-cyan-300/90">{icon}</span>}
          <span>{label}</span>
        </div>
        <div
          className={`bg-gradient-to-r ${accent} bg-clip-text text-transparent font-bold tabular-nums`}
        >
          {display}
          {unit && <span className="text-white/50 ml-0.5 text-[10px]">{unit}</span>}
        </div>
      </div>
      <div className="relative h-2 rounded-full bg-white/5 overflow-hidden ring-1 ring-white/10">
        <div
          className={`absolute inset-y-0 left-0 bg-gradient-to-r ${accent} rounded-full transition-[width] duration-75`}
          style={{ width: `${pct}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-lg shadow-cyan-500/40 pointer-events-none ring-2 ring-cyan-300/60 transition-transform group-hover:scale-125"
          style={{ left: `calc(${pct}% - 7px)` }}
        />
      </div>
    </div>
  );
}

const PRESET_LABELS: Record<PresetName, { name: string; desc: string }> = {
  default: { name: '默认', desc: '平衡状态' },
  calm: { name: '静谧', desc: '柔和流动' },
  storm: { name: '暴风', desc: '激烈动荡' },
  whirlpool: { name: '漩涡', desc: '旋转流动' },
  zeroG: { name: '失重', desc: '零重力漂浮' },
};

export function ControlPanel() {
  const s = useSimulationStore;
  const [collapsed, setCollapsed] = useState(false);

  const presets = Object.keys(PRESETS) as PresetName[];

  return (
    <div
      className={`fixed top-4 right-4 z-30 transition-all duration-500 ease-out ${
        collapsed ? 'translate-x-[calc(100%-52px)]' : ''
      }`}
    >
      <div className="relative">
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="absolute -left-12 top-3 w-10 h-10 rounded-xl bg-white/5 backdrop-blur-xl ring-1 ring-white/15 flex items-center justify-center text-white/70 hover:text-cyan-300 hover:bg-white/10 transition-all"
          title={collapsed ? '展开控制台' : '收起控制台'}
        >
          <Navigation size={18} className={`transition-transform ${collapsed ? '' : 'rotate-180'}`} />
        </button>

        <div className="w-[340px] rounded-2xl bg-white/[0.04] backdrop-blur-2xl ring-1 ring-white/10 shadow-2xl shadow-black/40 overflow-hidden">
          <div className="px-5 py-4 border-b border-white/5 bg-gradient-to-br from-cyan-500/[0.07] to-fuchsia-500/[0.07]">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-bold text-white tracking-tight flex items-center gap-2">
                  <Sparkles size={16} className="text-cyan-300" />
                  流体控制台
                </h2>
                <p className="text-[10px] text-white/40 mt-0.5 tracking-wide">实时物理参数调节</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={s.getState().resetAll}
                  className="group flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 ring-1 ring-white/10 text-[10px] text-white/70 hover:text-cyan-300 transition-all"
                  title="重置所有参数到默认值"
                >
                  <RotateCcw size={12} className="group-hover:rotate-180 transition-transform duration-500" />
                  重置参数
                </button>
                <button
                  onClick={s.getState().resetAll}
                  className="group flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500/20 to-fuchsia-500/20 hover:from-cyan-500/30 hover:to-fuchsia-500/30 ring-1 ring-cyan-400/30 hover:ring-cyan-300/50 text-[10px] text-cyan-200 hover:text-white transition-all shadow-lg shadow-cyan-500/10"
                  title="重置视角和所有参数到初始状态"
                >
                  <Maximize2 size={12} className="group-hover:scale-110 transition-transform" />
                  重置视角
                </button>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-4 max-h-[calc(100vh-210px)] overflow-y-auto pr-1 custom-scroll">
            <div>
              <div className="text-[10px] font-semibold text-white/40 uppercase tracking-[0.15em] mb-3 px-1">
                力场参数
              </div>
              <div className="space-y-4">
                <Slider
                  label="重力强度"
                  icon={<Gauge size={12} />}
                  value={s((st) => st.gravity)}
                  min={-30}
                  max={50}
                  step={0.1}
                  unit="G"
                  onChange={s((st) => st.setGravity)}
                  accent="from-cyan-400 to-blue-500"
                />
                <Slider
                  label="风向角度"
                  icon={<Wind size={12} />}
                  value={s((st) => st.windDirection)}
                  min={0}
                  max={360}
                  step={1}
                  unit="°"
                  onChange={s((st) => st.setWindDirection)}
                  accent="from-emerald-400 to-cyan-500"
                />
                <Slider
                  label="风速大小"
                  icon={<Wind size={12} />}
                  value={s((st) => st.windSpeed)}
                  min={0}
                  max={200}
                  step={0.5}
                  unit="m/s"
                  onChange={s((st) => st.setWindSpeed)}
                  accent="from-teal-400 to-emerald-500"
                />
                <Slider
                  label="波浪振幅"
                  icon={<Droplets size={12} />}
                  value={s((st) => st.waveAmplitude)}
                  min={0}
                  max={10}
                  step={0.05}
                  onChange={s((st) => st.setWaveAmplitude)}
                  accent="from-blue-400 to-indigo-500"
                />
                <Slider
                  label="波浪频率"
                  icon={<Droplets size={12} />}
                  value={s((st) => st.waveFrequency)}
                  min={0}
                  max={30}
                  step={0.1}
                  onChange={s((st) => st.setWaveFrequency)}
                  accent="from-indigo-400 to-purple-500"
                />
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

            <div>
              <div className="text-[10px] font-semibold text-white/40 uppercase tracking-[0.15em] mb-3 px-1">
                粒子参数
              </div>
              <div className="space-y-4">
                <Slider
                  label="粒子半径"
                  value={s((st) => st.particleRadius)}
                  min={1}
                  max={12}
                  step={0.1}
                  unit="px"
                  onChange={s((st) => st.setParticleRadius)}
                  accent="from-fuchsia-400 to-pink-500"
                />
                <Slider
                  label="碰撞强度"
                  value={s((st) => st.collisionStrength)}
                  min={0}
                  max={800}
                  step={1}
                  onChange={s((st) => st.setCollisionStrength)}
                  accent="from-pink-400 to-rose-500"
                />
                <Slider
                  label="粘度阻尼"
                  value={s((st) => st.viscosity)}
                  min={0}
                  max={5}
                  step={0.01}
                  onChange={s((st) => st.setViscosity)}
                  accent="from-rose-400 to-orange-500"
                />
                <Slider
                  label="渲染大小"
                  value={s((st) => st.particleSize)}
                  min={1}
                  max={10}
                  step={0.1}
                  unit="px"
                  onChange={s((st) => st.setParticleSize)}
                  accent="from-amber-400 to-yellow-500"
                />
                <Slider
                  label="辉光强度"
                  icon={<Sparkles size={12} />}
                  value={s((st) => st.bloomIntensity)}
                  min={0}
                  max={5}
                  step={0.05}
                  onChange={s((st) => st.setBloomIntensity)}
                  accent="from-yellow-400 to-amber-500"
                />
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

            <div>
              <div className="text-[10px] font-semibold text-white/40 uppercase tracking-[0.15em] mb-3 px-1">
                快速预设
              </div>
              <div className="grid grid-cols-2 gap-2">
                {presets.map((p) => (
                  <button
                    key={p}
                    onClick={() => s.getState().applyPreset(p)}
                    className="relative px-3 py-2.5 rounded-xl bg-white/[0.04] hover:bg-gradient-to-br hover:from-cyan-500/15 hover:to-fuchsia-500/15 ring-1 ring-white/10 hover:ring-cyan-400/30 text-left transition-all group overflow-hidden"
                  >
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-gradient-to-r from-cyan-400/0 via-cyan-400/10 to-fuchsia-400/0 transition-opacity" />
                    <div className="relative">
                      <div className="text-[12px] font-bold text-white group-hover:text-cyan-200">
                        {PRESET_LABELS[p].name}
                      </div>
                      <div className="text-[10px] text-white/40 group-hover:text-white/60 mt-0.5">
                        {PRESET_LABELS[p].desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1">
              <div className="rounded-xl bg-gradient-to-br from-cyan-500/[0.08] to-fuchsia-500/[0.08] ring-1 ring-white/5 p-3">
                <div className="text-[10px] text-white/50 leading-relaxed">
                  💡 <span className="text-white/70">提示：</span>
                  将鼠标移入画布会产生局部扰动场，推动周围粒子形成漩涡效果。
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
