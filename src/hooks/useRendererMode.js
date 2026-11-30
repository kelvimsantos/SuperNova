import { useEffect, useState } from 'react';
import useGameStore from './useGameStore';
import { RENDERER_MODES, detectWebGPU } from '../components/rendering/RendererMode';

const WEBGL_READY = {
  status: 'ready',
  effective: RENDERER_MODES.WEBGL,
  ctor: null,
  reason: '',
};

/**
 * Resolve o modo de renderização efetivo.
 * Se o jogador escolheu WebGPU, valida suporte antes de montar o Canvas.
 */
export const useRendererMode = () => {
  const requested =
    useGameStore((s) => s.graphicsSettings?.rendererMode) || RENDERER_MODES.WEBGL;

  const [state, setState] = useState(() =>
    requested === RENDERER_MODES.WEBGPU
      ? { status: 'detecting', effective: RENDERER_MODES.WEBGL, ctor: null, reason: '' }
      : WEBGL_READY
  );

  useEffect(() => {
    let cancelled = false;

    if (requested !== RENDERER_MODES.WEBGPU) {
      setState(WEBGL_READY);
      return () => {
        cancelled = true;
      };
    }

    setState({ status: 'detecting', effective: RENDERER_MODES.WEBGL, ctor: null, reason: '' });

    detectWebGPU().then((result) => {
      if (cancelled) return;

      if (result.supported) {
        setState({
          status: 'ready',
          effective: RENDERER_MODES.WEBGPU,
          ctor: result.ctor,
          reason: '',
        });
      } else {
        console.warn('WebGPU indisponível, usando WebGL:', result.reason);
        setState({
          status: 'ready',
          effective: RENDERER_MODES.WEBGL,
          ctor: null,
          reason: result.reason,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [requested]);

  return { requested, ...state };
};

export default useRendererMode;
