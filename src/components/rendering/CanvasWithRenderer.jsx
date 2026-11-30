import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { RENDERER_MODES } from './RendererMode';

const FALLBACK_FLAG = 'webgpuFallbackAttempted';

const persistWebGLFallback = () => {
  try {
    const settings = JSON.parse(localStorage.getItem('graphicsSettings') || '{}');
    settings.rendererMode = RENDERER_MODES.WEBGL;
    localStorage.setItem('graphicsSettings', JSON.stringify(settings));
  } catch {
    // sem storage: apenas segue
  }
};

const createRenderer = (mode, WebGPURenderer, canvas, glOptions) => {
  if (mode === RENDERER_MODES.WEBGPU && WebGPURenderer) {
    try {
      const renderer = new WebGPURenderer({
        canvas,
        antialias: !!glOptions?.antialias,
        powerPreference: glOptions?.powerPreference || 'high-performance',
      });

      // O R3F chama render() de forma síncrona, mas o backend WebGPU só fica
      // pronto depois de init(). Ignoramos os frames até lá.
      renderer.__ready = false;
      const originalRender = renderer.render.bind(renderer);
      renderer.render = (scene, camera) => {
        if (renderer.__ready) originalRender(scene, camera);
      };

      renderer
        .init()
        .then(() => {
          renderer.__ready = true;
          console.info('✅ Renderer WebGPU ativo');
          window.dispatchEvent(
            new CustomEvent('renderer-mode-applied', { detail: { mode: RENDERER_MODES.WEBGPU } })
          );
        })
        .catch((error) => {
          console.error('❌ WebGPU falhou ao iniciar:', error);
          persistWebGLFallback();
          let alreadyTried = false;
          try {
            alreadyTried = sessionStorage.getItem(FALLBACK_FLAG) === '1';
            sessionStorage.setItem(FALLBACK_FLAG, '1');
          } catch {
            // sem storage: evita loop apenas em memória
          }
          if (!alreadyTried) {
            window.location.reload();
            return;
          }
          window.dispatchEvent(
            new CustomEvent('renderer-mode-failed', {
              detail: { mode: RENDERER_MODES.WEBGL, error: String(error) },
            })
          );
        });

      return renderer;
    } catch (error) {
      console.warn('WebGPU indisponível, usando WebGL:', error);
      persistWebGLFallback();
    }
  }

  const renderer = new THREE.WebGLRenderer({ canvas, ...glOptions });
  console.info('✅ Renderer WebGL ativo');
  return renderer;
};

/**
 * Canvas do R3F que escolhe o backend conforme o modo pedido.
 * - 'webgl'  → THREE.WebGLRenderer (padrão, compatível)
 * - 'webgpu' → THREE.WebGPURenderer (experimental, com fallback automático)
 */
export const CanvasWithRenderer = ({
  children,
  rendererMode = RENDERER_MODES.WEBGL,
  webgpuCtor,
  glOptions,
  ...canvasProps
}) => {
  const gl = useMemo(
    () => (canvas) => createRenderer(rendererMode, webgpuCtor, canvas, glOptions),
    [rendererMode, webgpuCtor, glOptions]
  );

  return (
    <Canvas {...canvasProps} gl={gl}>
      {children}
    </Canvas>
  );
};
