## 1. 架构设计

```mermaid
graph TD
    subgraph "浏览器运行时"
        A["React 18 UI 层"] --> B["WebGPU 渲染引擎模块"]
        B --> C["计算管线（物理模拟）"]
        B --> D["渲染管线（粒子绘制）"]
        B --> E["后处理管线（Bloom）"]
    end
    subgraph "GPU 显存"
        F["粒子位置 Buffer"]
        G["粒子速度 Buffer"]
        H["空间哈希 Grid Buffer"]
        I["Uniform 参数 Buffer"]
        J["Ping-Pong Framebuffer"]
    end
    subgraph "状态管理"
        K["Zustand Store（物理参数）"]
        L["自定义 Hooks（FPS 统计）"]
    end
    C --> F
    C --> G
    C --> H
    C --> I
    D --> F
    D --> I
    E --> J
    K --> I
    L --> A
```

## 2. 技术选型说明

| 类别 | 技术方案 | 选型理由 |
|------|----------|----------|
| 前端框架 | **React 18 + TypeScript** | 强类型安全、组件化 UI、生态完善 |
| 构建工具 | **Vite 5** | 冷启动极速、HMR 流畅、原生 ESM |
| 样式方案 | **Tailwind CSS 3** | 原子化 CSS、快速构建复杂 UI、响应式便捷 |
| GPU 图形 | **原生 WebGPU API**（非 three.js） | 直接操作计算管线、最大性能、完全控制 Compute Shader |
| 状态管理 | **Zustand 4** | 轻量、无 boilerplate、支持订阅选择器避免不必要重渲染 |
| 图标库 | **lucide-react** | 现代 SVG 图标、按需打包、体积小 |
| 性能监控 | **自定义 FPS Hook** | 轻量无依赖，直接从 requestAnimationFrame 采样 |

**关键技术决策**：
- 不使用 three.js WebGPU 后端：原生 WebGPU Compute Shader 控制力更强，减少抽象层开销
- 粒子缓冲采用 **StorageBuffer + Ping-Pong** 双缓冲策略：计算着色器读写分离，避免数据竞争
- 碰撞检测使用 **空间哈希网格（Spatial Hashing）**：O(n) 复杂度，10 万粒子可实时处理
- 渲染采用 **Point Sprite + 自定义片元着色器**：圆形软粒子 + 辉光衰减

## 3. 路由定义

| 路由 | 用途 |
|-------|---------|
| `/` | 主页面：WebGPU 流体模拟渲染 + 控制台 |

## 4. 核心数据结构

### 4.1 粒子数据布局（GPU Buffer，每粒子 32 字节）
```typescript
interface Particle {
  positionX: number;    // f32
  positionY: number;    // f32
  velocityX: number;    // f32
  velocityY: number;    // f32
  phase: number;        // f32 (波浪相位)
  padding1: number;     // f32 (对齐到 256 位)
  padding2: number;     // f32
  padding3: number;     // f32
}
```

### 4.2 Uniform 参数缓冲（256 字节对齐）
```typescript
interface SimulationParams {
  gravity: number;          // 重力大小 (默认 9.8)
  windX: number;            // 风速 X 分量
  windY: number;            // 风速 Y 分量
  particleRadius: number;   // 粒子半径 (碰撞检测)
  collisionStrength: number;// 碰撞斥力系数
  viscosity: number;        // 粘度/阻尼系数
  waveAmplitude: number;    // 波浪振幅
  waveFrequency: number;    // 波浪频率
  deltaTime: number;        // 帧时间步长
  particleCount: number;    // 粒子总数
  gridResolution: number;   // 空间哈希网格分辨率
  gridCellSize: number;     // 网格单元大小
  padding: number[];        // 对齐填充
}
```

### 4.3 空间哈希网格单元
```typescript
// 每个网格单元存储该区域内的粒子索引列表
// 使用原子操作构建，计算着色器中并行遍历
```

## 5. 核心模块划分

### 5.1 目录结构
```
src/
├── components/
│   ├── ControlPanel.tsx      # 参数控制台（滑块组件集合）
│   ├── PerformanceMonitor.tsx # FPS/性能显示面板
│   ├── FluidCanvas.tsx       # WebGPU Canvas 容器组件
│   └── PageHeader.tsx        # 页面标题与说明
├── engine/
│   ├── WebGPURenderer.ts     # WebGPU 设备初始化、管线管理
│   ├── ParticleSystem.ts     # 粒子缓冲创建、数据上传
│   ├── shaders/
│   │   ├── physics.wgsl      # 物理模拟计算着色器
│   │   ├── render.wgsl       # 粒子渲染着色器
│   │   └── bloom.wgsl        # 辉光后处理着色器
│   └── SpatialHash.ts        # 空间哈希网格辅助类
├── hooks/
│   ├── useFPS.ts             # FPS 统计 Hook
│   └── useSimulationStore.ts # Zustand 物理参数 Store
├── pages/
│   └── HomePage.tsx          # 主页面组合
├── utils/
│   └── webgpu.ts             # WebGPU 兼容性检测工具
├── App.tsx
├── main.tsx
└── index.css
```

### 5.2 关键类与职责
| 模块 | 职责 | 关键方法 |
|------|------|----------|
| `WebGPURenderer` | WebGPU 设备/队列/交换链管理 | `init()`, `createComputePipeline()`, `createRenderPipeline()`, `frame()` |
| `ParticleSystem` | 粒子缓冲生命周期管理 | `createBuffers()`, `seedParticles()`, `updateUniforms()` |
| `physics.wgsl` | 物理模拟：重力+风力+碰撞+波浪 | `@compute` 入口，空间哈希查询邻居粒子 |
| `render.wgsl` | 粒子渲染：软圆+速度颜色映射 | `@vertex` Point Sprite 扩展，`@fragment` 辉光衰减 |
| `ControlPanel` | UI 参数调节组件 | 6 组 Slider + Reset 按钮 + Preset 预设 |

## 6. 性能优化策略

1. **计算/渲染并行**：利用 WebGPU 异步提交，计算 Pass 和渲染 Pass 重叠执行
2. **双缓冲 Ping-Pong**：位置/速度 Buffer 双份交替读写，避免资源 BARRIER 阻塞
3. **工作组尺寸调优**：`workgroup_size = 256`，匹配 GPU Wavefront 大小
4. **空间哈希分桶**：粒子按位置哈希到 64x64 网格，仅检查相邻 9 单元
5. **Uniform Buffer 复用**：每帧仅更新 deltaTime 和参数，不重建缓冲
6. **粒子渲染**：使用 `PointList` 拓扑 + `PointSize` 顶点扩展，单 DrawCall 完成
7. **React 优化**：Zustand selector 避免画布组件重渲染，控制台独立批量更新
8. **帧率自适应**：若 FPS<45，自动降低碰撞强度/启用简化物理模式

## 7. 着色器核心算法概要

**物理模拟着色器关键逻辑**：
```wgsl
// 1. 应用重力 + 风力
velocity.y += gravity * dt;
velocity.x += windX * dt;

// 2. 波浪力场扰动（基于正弦波叠加）
wave = sin(position.x * freq + phase) * amplitude;
velocity.y += wave * dt * 2.0;

// 3. 空间哈希查询 & 碰撞（邻居粒子斥力）
cell = getCell(position);
for (dx = -1..1, dy = -1..1) {
  neighbors = getParticlesInCell(cell + vec2(dx,dy));
  for (n in neighbors) {
    diff = position - n.position;
    dist = length(diff);
    if (dist < radius * 2 && dist > 0.001) {
      force = normalize(diff) * (radius*2 - dist) * strength;
      velocity += force * dt;
    }
  }
}

// 4. 边界约束（反弹）
if (position.x < 0 || position.x > width) velocity.x *= -0.8;
if (position.y < 0 || position.y > height) velocity.y *= -0.8;

// 5. 速度阻尼（粘度）
velocity *= (1.0 - viscosity * dt);

// 6. 更新位置
position += velocity * dt;
```
