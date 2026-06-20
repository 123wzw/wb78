export async function checkWebGPUSupport(): Promise<{
  supported: boolean;
  errorMessage?: string;
}> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
    return {
      supported: false,
      errorMessage: '当前浏览器不支持 WebGPU。请使用最新版 Chrome (113+)、Edge 或 Safari 17.4+。',
    };
  }

  try {
    const adapter = await (navigator as Navigator & { gpu: GPU }).gpu.requestAdapter();
    if (!adapter) {
      return {
        supported: false,
        errorMessage: '无法获取 WebGPU 适配器。请检查显卡驱动或硬件兼容性。',
      };
    }
    return { supported: true };
  } catch (err) {
    return {
      supported: false,
      errorMessage: `WebGPU 初始化失败: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
