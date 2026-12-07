/**
 * Caminho de processamento na CPU para o Bloco 4.
 * Reutiliza o mesmo ImageData entre quadros para evitar alocações repetidas
 * e executa os filtros injetados via objeto `filters` (compatível com cpuFilters).
 */

export function createCpuPath({ filters, outCanvas }) {
  if (!filters) {
    throw new Error('createCpuPath exige o parâmetro `filters`.');
  }
  if (!outCanvas) {
    throw new Error('createCpuPath exige o parâmetro `outCanvas`.');
  }

  let width = outCanvas.width || 1280;
  let height = outCanvas.height || 720;
  let sourceEl = null;

  // Canvas 2D fora da tela para capturar o elemento de entrada na resolução atual
  const workCanvas = document.createElement('canvas');
  workCanvas.width = width;
  workCanvas.height = height;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });

  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  let frameImageData = workCtx.createImageData(width, height);

  function reallocBuffers(w, h) {
    width = Math.max(1, Math.floor(w));
    height = Math.max(1, Math.floor(h));
    outCanvas.width = width;
    outCanvas.height = height;
    workCanvas.width = width;
    workCanvas.height = height;
    frameImageData = workCtx.createImageData(width, height);
  }

  function setSize(w, h) {
    reallocBuffers(w, h);
  }

  function setSource(el) {
    sourceEl = el || null;
  }

  function applyNamedFilter(name, imageData, deficiency, severity, radius) {
    if (name === 'simulate') {
      if (typeof filters.simulateImageData === 'function') {
        filters.simulateImageData(imageData, deficiency, severity);
      } else if (typeof filters.simulatePixel === 'function') {
        const d = imageData.data;
        for (let i = 0; i < d.length; i += 4) {
          const [r, g, b] = filters.simulatePixel([d[i], d[i + 1], d[i + 2]], deficiency, severity);
          d[i] = r;
          d[i + 1] = g;
          d[i + 2] = b;
        }
      }
      return;
    }

    if (name === 'daltonize') {
      if (typeof filters.daltonizeImageData === 'function') {
        filters.daltonizeImageData(imageData, deficiency, severity);
      } else if (typeof filters.daltonizePixel === 'function') {
        const d = imageData.data;
        for (let i = 0; i < d.length; i += 4) {
          const [r, g, b] = filters.daltonizePixel([d[i], d[i + 1], d[i + 2]], deficiency, severity);
          d[i] = r;
          d[i + 1] = g;
          d[i + 2] = b;
        }
      }
      return;
    }

    if (name === 'simulate+blur') {
      applyNamedFilter('simulate', imageData, deficiency, severity, radius);
      if (typeof filters.blur5x5ImageData === 'function') {
        filters.blur5x5ImageData(imageData, radius);
      } else if (typeof filters.blur5x5FullImageData === 'function') {
        filters.blur5x5FullImageData(imageData);
      }
      return;
    }

    if (name === 'blur') {
      if (typeof filters.blur5x5ImageData === 'function') {
        filters.blur5x5ImageData(imageData, radius);
      }
    }
  }

  function captureSourceToWorkCanvas() {
    if (!sourceEl || !workCtx) return false;
    if (sourceEl instanceof HTMLVideoElement && sourceEl.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      return false;
    }
    workCtx.clearRect(0, 0, width, height);
    workCtx.drawImage(sourceEl, 0, 0, width, height);
    return true;
  }

  /**
   * Executa um filtro nomeado ('simulate', 'daltonize', 'simulate+blur')
   * reutilizando o mesmo buffer ImageData e desenhando em outCanvas.
   * @param {'simulate' | 'daltonize' | 'simulate+blur' | string} name
   * @param {{ deficiency?: string, severity?: number, radius?: number }} [opts]
   */
  function runFilter(name, opts = {}) {
    if (!outCtx || !workCtx) return;
    if (sourceEl) {
      captureSourceToWorkCanvas();
    }

    const imgData = workCtx.getImageData(0, 0, width, height, frameImageData);
    frameImageData.data.set(imgData.data);

    const deficiency = opts.deficiency ?? 'deutan';
    const severity = opts.severity ?? 1.0;
    const radius = opts.radius ?? 1.0;

    applyNamedFilter(name, frameImageData, deficiency, severity, radius);
    outCtx.putImageData(frameImageData, 0, 0);
  }

  /**
   * Renderiza um quadro a partir do estado atual (modo de painel único na CPU;
   * a interface deve sinalizar esta limitação no modo CPU).
   * @param {object} state
   */
  function renderFrame(state = {}) {
    if (!outCtx || !workCtx) return;

    const targetRes = Array.isArray(state.resolution) && state.resolution.length === 2 ? state.resolution : null;
    if (targetRes && (targetRes[0] !== width || targetRes[1] !== height)) {
      reallocBuffers(targetRes[0], targetRes[1]);
    }

    if (!captureSourceToWorkCanvas()) return;

    const imgData = workCtx.getImageData(0, 0, width, height, frameImageData);
    frameImageData.data.set(imgData.data);

    const deficiency = state.deficiency ?? 'deutan';
    const severity = state.severity ?? 1.0;
    const blurEnabled = Boolean(state.lowVision?.enabled);
    const radius = state.lowVision?.radius ?? 1.0;

    // No modo CPU, exibe painel único conforme viewMode (limitação declarada na UI)
    if (state.viewMode === 'original') {
      outCtx.putImageData(frameImageData, 0, 0);
      return;
    }

    if (state.viewMode === 'corr') {
      applyNamedFilter('daltonize', frameImageData, deficiency, severity, radius);
      if (blurEnabled) {
        applyNamedFilter('blur', frameImageData, deficiency, severity, radius);
      }
    } else {
      // 'sim' ou padrão: simulação (com ou sem desfoque de baixa visão)
      applyNamedFilter(blurEnabled ? 'simulate+blur' : 'simulate', frameImageData, deficiency, severity, radius);
    }

    outCtx.putImageData(frameImageData, 0, 0);
  }

  function destroy() {
    sourceEl = null;
    workCanvas.width = 0;
    workCanvas.height = 0;
  }

  return {
    setSource,
    setSize,
    runFilter,
    renderFrame,
    destroy,
  };
}
