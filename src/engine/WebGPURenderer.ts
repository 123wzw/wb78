import physicsShader from './shaders/physics.wgsl?raw';
import renderShader from './shaders/render.wgsl?raw';
import bloomShader from './shaders/bloom.wgsl?raw';

export interface EngineCallbacks {
  onFPS?: (fps: number, frameTime: number) => void;
  onError?: (message: string) => void;
}

export interface EngineState {
  gravity: number;
  windX: number;
  windY: number;
  particleRadius: number;
  collisionStrength: number;
  viscosity: number;
  waveAmplitude: number;
  waveFrequency: number;
  particleSize: number;
  bloomIntensity: number;
}

const WORKGROUP_SIZE = 256;
const MAX_PARTICLES_PER_CELL = 64;
const GRID_RESOLUTION = 64;
const PARTICLE_COUNT = 100000;
const FLOAT_SIZE = 4;
const U32_SIZE = 4;

export class WebGPURenderer {
  private canvas: HTMLCanvasElement;
  private callbacks: EngineCallbacks;
  private device!: GPUDevice;
  private context!: GPUCanvasContext;
  private format!: GPUTextureFormat;

  private positionBuffer!: GPUBuffer;
  private velocityBuffer!: GPUBuffer;
  private phaseBuffer!: GPUBuffer;
  private gridCounterBuffer!: GPUBuffer;
  private gridCellBuffer!: GPUBuffer;
  private uniformBuffer!: GPUBuffer;
  private renderUniformBuffer!: GPUBuffer;
  private bloomUniformBuffer!: GPUBuffer;

  private sceneTexture: GPUTexture | null = null;
  private sceneTextureView: GPUTextureView | null = null;
  private sceneSampler!: GPUSampler;
  private sceneTextureGeneration: number = 0;

  private clearGridPipeline!: GPUComputePipeline;
  private buildGridPipeline!: GPUComputePipeline;
  private simulatePipeline!: GPUComputePipeline;
  private particleRenderPipeline!: GPURenderPipeline;
  private bloomPipeline!: GPURenderPipeline;

  private computeBindGroup!: GPUBindGroup;
  private renderBindGroup!: GPUBindGroup;
  private bloomBindGroup: GPUBindGroup | null = null;
  private bloomBindGroupGeneration: number = -1;

  private animationFrameId: number = 0;
  private lastTime: number = 0;
  private frameCount: number = 0;
  private fpsAccum: number = 0;
  private fpsUpdateTimer: number = 0;
  private running: boolean = false;
  private destroyed: boolean = false;

  private mouseX: number = -10000;
  private mouseY: number = -10000;
  private mouseRadius: number = 120;
  private globalTime: number = 0;

  private state: EngineState = {
    gravity: 9.8,
    windX: 15,
    windY: 0,
    particleRadius: 4,
    collisionStrength: 280,
    viscosity: 0.8,
    waveAmplitude: 1.2,
    waveFrequency: 8,
    particleSize: 3.5,
    bloomIntensity: 1.8,
  };

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
  }

  get particleCount() {
    return PARTICLE_COUNT;
  }

  updateState(partial: Partial<EngineState>) {
    this.state = { ...this.state, ...partial };
  }

  updateWind(directionDeg: number, speed: number) {
    const rad = (directionDeg * Math.PI) / 180;
    this.state.windX = Math.cos(rad) * speed;
    this.state.windY = Math.sin(rad) * speed;
  }

  setMousePosition(x: number, y: number) {
    this.mouseX = x;
    this.mouseY = y;
  }

  setMouseActive(active: boolean) {
    if (!active) {
      this.mouseX = -10000;
      this.mouseY = -10000;
    }
  }

  async init(): Promise<boolean> {
    try {
      if (!('gpu' in navigator)) {
        this.callbacks.onError?.('浏览器不支持 WebGPU');
        return false;
      }

      const adapter = await (navigator as Navigator & { gpu: GPU }).gpu.requestAdapter({
        powerPreference: 'high-performance',
      });
      if (!adapter) {
        this.callbacks.onError?.('无法获取 GPU 适配器');
        return false;
      }

      this.device = await adapter.requestDevice({
        requiredFeatures: [],
        requiredLimits: {
          maxStorageBuffersPerShaderStage: 8,
          maxComputeWorkgroupStorageSize: 32768,
          maxComputeInvocationsPerWorkgroup: 1024,
        },
      });

      this.device.lost.then((info) => {
        console.warn('WebGPU Device lost:', info);
        this.callbacks.onError?.(`GPU 设备丢失: ${info.message}`);
        this.running = false;
      });

      this.setupContext();
      this.createBuffers();
      this.seedParticles();
      this.createPipelines();
      this.resize();

      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.callbacks.onError?.(`初始化失败: ${msg}`);
      return false;
    }
  }

  private setupContext() {
    this.context = this.canvas.getContext('webgpu')!;
    this.format = (navigator as Navigator & { gpu: GPU }).gpu.getPreferredCanvasFormat();
    this.context.configure({
      device: this.device,
      format: this.format,
      alphaMode: 'premultiplied',
    });
  }

  private createBuffers() {
    const particleFloats = PARTICLE_COUNT * 2;
    this.positionBuffer = this.device.createBuffer({
      size: particleFloats * FLOAT_SIZE,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      label: 'positions',
    });
    this.velocityBuffer = this.device.createBuffer({
      size: particleFloats * FLOAT_SIZE,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      label: 'velocities',
    });
    this.phaseBuffer = this.device.createBuffer({
      size: PARTICLE_COUNT * FLOAT_SIZE,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      label: 'phases',
    });

    const gridCells = GRID_RESOLUTION * GRID_RESOLUTION;
    this.gridCounterBuffer = this.device.createBuffer({
      size: gridCells * U32_SIZE,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      label: 'gridCounters',
    });
    this.gridCellBuffer = this.device.createBuffer({
      size: gridCells * MAX_PARTICLES_PER_CELL * U32_SIZE,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      label: 'gridCells',
    });

    this.uniformBuffer = this.device.createBuffer({
      size: 256,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      label: 'simUniforms',
    });
    this.renderUniformBuffer = this.device.createBuffer({
      size: 64,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      label: 'renderUniforms',
    });
    this.bloomUniformBuffer = this.device.createBuffer({
      size: 64,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      label: 'bloomUniforms',
    });
  }

  private seedParticles() {
    const w = this.canvas.clientWidth || 1280;
    const h = this.canvas.clientHeight || 720;

    const pos = new Float32Array(PARTICLE_COUNT * 2);
    const vel = new Float32Array(PARTICLE_COUNT * 2);
    const phase = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const pi = i * 2;
      pos[pi] = Math.random() * w;
      pos[pi + 1] = Math.random() * h * 0.8 + h * 0.1;
      const angle = Math.random() * Math.PI * 2;
      const spd = 20 + Math.random() * 40;
      vel[pi] = Math.cos(angle) * spd;
      vel[pi + 1] = Math.sin(angle) * spd;
      phase[i] = Math.random() * Math.PI * 2;
    }

    this.device.queue.writeBuffer(this.positionBuffer, 0, pos);
    this.device.queue.writeBuffer(this.velocityBuffer, 0, vel);
    this.device.queue.writeBuffer(this.phaseBuffer, 0, phase);

    const gridCells = GRID_RESOLUTION * GRID_RESOLUTION;
    const zeros = new Uint32Array(gridCells).fill(0);
    this.device.queue.writeBuffer(this.gridCounterBuffer, 0, zeros);
    const cellZeros = new Uint32Array(gridCells * MAX_PARTICLES_PER_CELL).fill(0xffffffff);
    this.device.queue.writeBuffer(this.gridCellBuffer, 0, cellZeros);
  }

  private createPipelines() {
    const computeModule = this.device.createShaderModule({
      code: physicsShader,
      label: 'physicsShader',
    });
    const renderModule = this.device.createShaderModule({
      code: renderShader,
      label: 'renderShader',
    });
    const bloomModule = this.device.createShaderModule({
      code: bloomShader,
      label: 'bloomShader',
    });

    const computeLayout = this.device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
      ],
    });

    this.clearGridPipeline = this.device.createComputePipeline({
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [computeLayout] }),
      compute: { module: computeModule, entryPoint: 'clearGrid' },
    });
    this.buildGridPipeline = this.device.createComputePipeline({
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [computeLayout] }),
      compute: { module: computeModule, entryPoint: 'buildGrid' },
    });
    this.simulatePipeline = this.device.createComputePipeline({
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [computeLayout] }),
      compute: { module: computeModule, entryPoint: 'simulate' },
    });

    this.computeBindGroup = this.device.createBindGroup({
      layout: computeLayout,
      entries: [
        { binding: 0, resource: { buffer: this.positionBuffer } },
        { binding: 1, resource: { buffer: this.velocityBuffer } },
        { binding: 2, resource: { buffer: this.phaseBuffer } },
        { binding: 3, resource: { buffer: this.gridCounterBuffer } },
        { binding: 4, resource: { buffer: this.gridCellBuffer } },
        { binding: 5, resource: { buffer: this.uniformBuffer } },
      ],
    });

    const renderBindGroupLayout = this.device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
        { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
      ],
    });

    this.particleRenderPipeline = this.device.createRenderPipeline({
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [renderBindGroupLayout] }),
      vertex: { module: renderModule, entryPoint: 'vs_main' },
      fragment: {
        module: renderModule,
        entryPoint: 'fs_main',
        targets: [{
          format: this.format,
          blend: {
            color: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' },
            alpha: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' },
          },
          writeMask: GPUColorWrite.ALL,
        }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
    });

    this.renderBindGroup = this.device.createBindGroup({
      layout: renderBindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: this.positionBuffer } },
        { binding: 1, resource: { buffer: this.velocityBuffer } },
        { binding: 2, resource: { buffer: this.renderUniformBuffer } },
      ],
    });

    const bloomBindGroupLayout = this.device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
      ],
    });

    this.bloomPipeline = this.device.createRenderPipeline({
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [bloomBindGroupLayout] }),
      vertex: { module: bloomModule, entryPoint: 'vs_quad' },
      fragment: {
        module: bloomModule,
        entryPoint: 'fs_bloom',
        targets: [{ format: this.format }],
      },
      primitive: { topology: 'triangle-list' },
    });

    this.sceneSampler = this.device.createSampler({
      magFilter: 'linear',
      minFilter: 'linear',
      mipmapFilter: 'linear',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge',
    });
  }

  private ensureSceneTexture(width: number, height: number): boolean {
    if (
      this.sceneTexture !== null &&
      this.sceneTexture.width === width &&
      this.sceneTexture.height === height
    ) {
      return false;
    }

    if (this.sceneTexture !== null) {
      this.sceneTexture.destroy();
      this.sceneTexture = null;
      this.sceneTextureView = null;
    }

    this.sceneTexture = this.device.createTexture({
      size: [width, height, 1],
      format: this.format,
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.COPY_DST,
      label: 'sceneTex',
    });
    this.sceneTextureView = this.sceneTexture.createView();
    this.sceneTextureGeneration++;
    return true;
  }

  private ensureBloomBindGroup(): GPUBindGroup {
    if (
      this.bloomBindGroup !== null &&
      this.bloomBindGroupGeneration === this.sceneTextureGeneration
    ) {
      return this.bloomBindGroup;
    }

    this.bloomBindGroup = this.device.createBindGroup({
      layout: this.bloomPipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: this.sceneTextureView! },
        { binding: 1, resource: this.sceneSampler },
        { binding: 2, resource: { buffer: this.bloomUniformBuffer } },
      ],
    });
    this.bloomBindGroupGeneration = this.sceneTextureGeneration;
    return this.bloomBindGroup;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.floor(this.canvas.clientWidth * dpr);
    const height = Math.floor(this.canvas.clientHeight * dpr);

    if (width < 1 || height < 1) return;

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    this.ensureSceneTexture(width, height);
  }

  private updateUniforms(dt: number, width: number, height: number) {
    const simData = new Float32Array(48);
    simData[0] = this.state.gravity * 60;
    simData[1] = this.state.windX * 60;
    simData[2] = this.state.windY * 60;
    simData[3] = this.state.particleRadius;
    simData[4] = this.state.collisionStrength;
    simData[5] = this.state.viscosity;
    simData[6] = this.state.waveAmplitude;
    simData[7] = this.state.waveFrequency;
    simData[8] = dt;
    simData[9] = PARTICLE_COUNT;
    simData[10] = GRID_RESOLUTION;
    const gridCellSize = Math.max(width, height) / GRID_RESOLUTION;
    simData[11] = gridCellSize;
    simData[12] = width;
    simData[13] = height;
    simData[14] = this.globalTime;
    simData[15] = this.mouseX;
    simData[16] = this.mouseY;
    simData[17] = this.mouseRadius;
    this.device.queue.writeBuffer(this.uniformBuffer, 0, simData);

    const renderData = new Float32Array(8);
    renderData[0] = width;
    renderData[1] = height;
    renderData[2] = this.state.particleSize * Math.max(1, dprScale(width, height));
    renderData[3] = this.state.bloomIntensity;
    renderData[4] = this.globalTime;
    this.device.queue.writeBuffer(this.renderUniformBuffer, 0, renderData);

    const bloomData = new Float32Array(8);
    bloomData[0] = width;
    bloomData[1] = height;
    bloomData[2] = 0.4;
    bloomData[3] = 5.0;
    bloomData[4] = this.state.bloomIntensity;
    bloomData[5] = 0.55;
    bloomData[6] = this.globalTime;
    this.device.queue.writeBuffer(this.bloomUniformBuffer, 0, bloomData);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.loop();
  }

  stop() {
    this.running = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = 0;
    }
  }

  destroy() {
    this.destroyed = true;
    this.stop();
    try {
      this.positionBuffer?.destroy();
      this.velocityBuffer?.destroy();
      this.phaseBuffer?.destroy();
      this.gridCounterBuffer?.destroy();
      this.gridCellBuffer?.destroy();
      this.uniformBuffer?.destroy();
      this.renderUniformBuffer?.destroy();
      this.bloomUniformBuffer?.destroy();
      this.sceneTexture?.destroy();
    } catch {}
    this.sceneTexture = null;
    this.sceneTextureView = null;
    this.bloomBindGroup = null;
  }

  private loop = () => {
    if (!this.running || this.destroyed) return;

    const now = performance.now();
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.globalTime += dt;
    if (dt > 0.05) dt = 0.05;

    this.frameCount++;
    this.fpsAccum += dt;
    this.fpsUpdateTimer += dt;
    if (this.fpsUpdateTimer >= 0.25) {
      const fps = this.frameCount / this.fpsAccum;
      const avgFrameTime = (this.fpsAccum / this.frameCount) * 1000;
      this.callbacks.onFPS?.(fps, avgFrameTime);
      this.frameCount = 0;
      this.fpsAccum = 0;
      this.fpsUpdateTimer = 0;
    }

    this.resize();
    const width = this.canvas.width;
    const height = this.canvas.height;
    if (width < 1 || height < 1 || !this.sceneTextureView) {
      this.animationFrameId = requestAnimationFrame(this.loop);
      return;
    }

    this.updateUniforms(dt, width, height);

    let commandEncoder: GPUCommandEncoder;
    try {
      commandEncoder = this.device.createCommandEncoder();
    } catch (err) {
      console.error('Failed to create command encoder:', err);
      this.running = false;
      this.callbacks.onError?.('GPU 命令编码器创建失败，渲染已停止');
      return;
    }

    {
      const pass = commandEncoder.beginComputePass();

      const gridCells = GRID_RESOLUTION * GRID_RESOLUTION;
      const clearWG = Math.ceil(gridCells / WORKGROUP_SIZE);
      pass.setPipeline(this.clearGridPipeline);
      pass.setBindGroup(0, this.computeBindGroup);
      pass.dispatchWorkgroups(clearWG, 1, 1);

      const simWG = Math.ceil(PARTICLE_COUNT / WORKGROUP_SIZE);
      pass.setPipeline(this.buildGridPipeline);
      pass.setBindGroup(0, this.computeBindGroup);
      pass.dispatchWorkgroups(simWG, 1, 1);

      pass.setPipeline(this.simulatePipeline);
      pass.setBindGroup(0, this.computeBindGroup);
      pass.dispatchWorkgroups(simWG, 1, 1);

      pass.end();
    }

    {
      const renderPass = commandEncoder.beginRenderPass({
        colorAttachments: [{
          view: this.sceneTextureView,
          clearValue: { r: 0.015, g: 0.02, b: 0.04, a: 1 },
          loadOp: 'clear',
          storeOp: 'store',
        }],
      });
      renderPass.setPipeline(this.particleRenderPipeline);
      renderPass.setBindGroup(0, this.renderBindGroup);
      renderPass.draw(6, PARTICLE_COUNT, 0, 0);
      renderPass.end();
    }

    const bloomBG = this.ensureBloomBindGroup();

    {
      const finalPass = commandEncoder.beginRenderPass({
        colorAttachments: [{
          view: this.context.getCurrentTexture().createView(),
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
          loadOp: 'clear',
          storeOp: 'store',
        }],
      });
      finalPass.setPipeline(this.bloomPipeline);
      finalPass.setBindGroup(0, bloomBG);
      finalPass.draw(6, 1, 0, 0);
      finalPass.end();
    }

    try {
      this.device.queue.submit([commandEncoder.finish()]);
    } catch (err) {
      console.error('Failed to submit command buffer:', err);
      this.running = false;
      this.callbacks.onError?.('GPU 命令提交失败，渲染已停止');
      return;
    }

    this.animationFrameId = requestAnimationFrame(this.loop);
  };
}

function dprScale(w: number, h: number): number {
  const area = w * h;
  const base = 1920 * 1080;
  return Math.sqrt(area / base);
}
