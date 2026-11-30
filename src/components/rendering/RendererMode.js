// src/components/rendering/RendererMode.js

// Modos de renderização suportados pelo jogo.
export const RENDERER_MODES = {
  WEBGL: 'webgl',
  WEBGPU: 'webgpu',
};

export const DEFAULT_RENDERER_MODE = RENDERER_MODES.WEBGL;

const ENV_RENDERER_MODE = (import.meta.env?.VITE_RENDERER_MODE || '').toLowerCase();

export const isWebGPUSupported = () => {
  try {
    return typeof navigator !== 'undefined' && !!navigator.gpu;
  } catch {
    return false;
  }
};

// Lê o modo escolhido nas configurações (localStorage) ou na env de build.
export const getRequestedRendererMode = () => {
  try {
    const saved = JSON.parse(localStorage.getItem('graphicsSettings') || '{}');
    if (saved.rendererMode === RENDERER_MODES.WEBGPU) return RENDERER_MODES.WEBGPU;
    if (saved.rendererMode === RENDERER_MODES.WEBGL) return RENDERER_MODES.WEBGL;
  } catch {
    // localStorage indisponível: segue para o padrão
  }

  return ENV_RENDERER_MODE === RENDERER_MODES.WEBGPU
    ? RENDERER_MODES.WEBGPU
    : RENDERER_MODES.WEBGL;
};

let webgpuModulePromise = null;

// Carrega o renderer WebGPU do three sob demanda para não inflar o bundle WebGL.
export const loadWebGPURenderer = () => {
  if (!webgpuModulePromise) {
    webgpuModulePromise = import('three/addons/renderers/webgpu/WebGPURenderer.js')
      .then((module) => module.WebGPURenderer || module.default || null)
      .catch((error) => {
        console.warn('Falha ao carregar WebGPURenderer:', error);
        return null;
      });
  }

  return webgpuModulePromise;
};

// Verifica de verdade se WebGPU pode ser usado (navegador + adaptador + módulo).
export const detectWebGPU = async () => {
  if (!isWebGPUSupported()) {
    return { supported: false, reason: 'navigator.gpu indisponível' };
  }

  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      return { supported: false, reason: 'Nenhum adaptador WebGPU encontrado' };
    }
  } catch (error) {
    return {
      supported: false,
      reason: `Falha ao obter adaptador: ${error?.message || error}`,
    };
  }

  const WebGPURenderer = await loadWebGPURenderer();
  if (!WebGPURenderer) {
    return { supported: false, reason: 'Módulo WebGPU do three indisponível' };
  }

  return { supported: true, ctor: WebGPURenderer, reason: '' };
};
