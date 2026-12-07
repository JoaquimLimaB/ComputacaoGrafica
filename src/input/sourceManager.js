/**
 * Gerenciador de fonte de entrada do Bloco 4.
 * Observa store.source, store.imageName e store.imageFile, gerencia a webcam,
 * aplica fallback para imagem de teste em caso de erro e lê pixels via sampleAt(u, v).
 */

import { startWebcam, stopWebcam } from './webcam.js';
import { loadImageFromFile, loadTestImage, listTestImages as fetchTestImages } from './imageLoader.js';

/**
 * Obtém largura e altura intrínsecas de vídeo, imagem, ImageBitmap ou canvas.
 * @param {HTMLVideoElement | HTMLImageElement | ImageBitmap | HTMLCanvasElement | null} el
 * @returns {{ width: number, height: number }}
 */
function getElementDimensions(el) {
  if (!el) return { width: 0, height: 0 };
  if (el instanceof HTMLVideoElement) {
    return { width: el.videoWidth || 0, height: el.videoHeight || 0 };
  }
  if (el instanceof HTMLImageElement) {
    return { width: el.naturalWidth || el.width || 0, height: el.naturalHeight || el.height || 0 };
  }
  return { width: el.width || 0, height: el.height || 0 };
}

/**
 * Cria o gerenciador de fonte conectado ao store compartilhado.
 * @param {{
 *   store: { get: () => object, set: (patch: object) => void, subscribe: (fn: Function) => Function },
 *   imagesBaseUrl?: string,
 *   onSource?: (el: HTMLVideoElement | ImageBitmap) => void,
 *   onError?: (message: string) => void
 * }} params
 */
export function createSourceManager({ store, imagesBaseUrl = './assets/test-images/', onSource, onError }) {
  let currentElement = null;
  let testImagesCache = [];
  let requestSeq = 0;
  let lastKey = '';

  // Canvas 1x1 auxiliar reutilizável para amostragem em (u, v) com origem no canto superior esquerdo
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = 1;
  sampleCanvas.height = 1;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  function emitError(msg) {
    console.warn('[sourceManager]', msg);
    if (typeof onError === 'function') {
      onError(msg);
    }
  }

  function setCurrentElement(el) {
    if (currentElement && typeof currentElement.close === 'function' && currentElement !== el) {
      currentElement.close();
    }
    currentElement = el;
    if (typeof onSource === 'function') {
      onSource(el);
    }
  }

  async function ensureTestImages() {
    if (testImagesCache.length > 0) return testImagesCache;
    try {
      testImagesCache = await fetchTestImages(imagesBaseUrl);
    } catch (err) {
      emitError(`Erro ao ler lista de imagens de teste: ${err.message}`);
      testImagesCache = [];
    }
    return testImagesCache;
  }

  async function fallbackToTestImage(reasonMessage) {
    emitError(`${reasonMessage} Alternando para imagem de teste.`);
    const names = await ensureTestImages();
    if (names.length === 0) return;

    const currentState = store.get();
    const chosenName =
      currentState.imageName && names.includes(currentState.imageName)
        ? currentState.imageName
        : names[0];

    try {
      const bitmap = await loadTestImage(chosenName, imagesBaseUrl);
      setCurrentElement(bitmap);
    } catch (err) {
      emitError(`Falha também no fallback de imagem "${chosenName}": ${err.message}`);
    }
  }

  async function syncSource(state) {
    const seq = ++requestSeq;
    const sourceType = state.source || 'image';
    const imageName = state.imageName || null;
    const imageFile = state.imageFile || null;

    const key = `${sourceType}::${imageName || ''}::${imageFile ? `${imageFile.name}_${imageFile.size}_${imageFile.lastModified}` : ''}`;
    if (key === lastKey && currentElement) {
      return;
    }
    lastKey = key;

    if (sourceType !== 'webcam') {
      stopWebcam();
    }

    if (sourceType === 'webcam') {
      try {
        const videoEl = await startWebcam();
        if (seq !== requestSeq) {
          stopWebcam();
          return;
        }
        setCurrentElement(videoEl);
      } catch (err) {
        if (seq !== requestSeq) return;
        await fallbackToTestImage(err.message);
      }
      return;
    }

    if (sourceType === 'image' && imageFile) {
      try {
        const bitmap = await loadImageFromFile(imageFile);
        if (seq !== requestSeq) {
          bitmap.close();
          return;
        }
        setCurrentElement(bitmap);
      } catch (err) {
        if (seq !== requestSeq) return;
        await fallbackToTestImage(`Falha ao carregar arquivo "${imageFile.name}": ${err.message}`);
      }
      return;
    }

    // Modo imagem de teste (padrão)
    const names = await ensureTestImages();
    if (seq !== requestSeq) return;

    const targetName = imageName && names.includes(imageName) ? imageName : names[0];
    if (!targetName) {
      emitError('Nenhuma imagem disponível em manifest.json.');
      return;
    }

    try {
      const bitmap = await loadTestImage(targetName, imagesBaseUrl);
      if (seq !== requestSeq) {
        bitmap.close();
        return;
      }
      if (state.imageName !== targetName) {
        store.set({ imageName: targetName });
      }
      setCurrentElement(bitmap);
    } catch (err) {
      if (seq !== requestSeq) return;
      emitError(`Erro ao carregar imagem "${targetName}": ${err.message}`);
    }
  }

  const unsubscribe = store.subscribe((nextState, changedKeys) => {
    if (!changedKeys) {
      syncSource(nextState);
      return;
    }
    if (
      changedKeys.includes('source') ||
      changedKeys.includes('imageName') ||
      changedKeys.includes('imageFile')
    ) {
      syncSource(nextState);
    }
  });

  // Inicialização imediata com o estado atual do store
  ensureTestImages().finally(() => {
    syncSource(store.get());
  });

  /**
   * Retorna [r, g, b] (0..255) na coordenada normalizada (u, v) em [0, 1],
   * com origem (0, 0) no canto superior esquerdo.
   * @param {number} u
   * @param {number} v
   * @returns {[number, number, number] | null}
   */
  function sampleAt(u, v) {
    if (!currentElement || !sampleCtx) return null;
    if (currentElement instanceof HTMLVideoElement && currentElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      return null;
    }

    const { width, height } = getElementDimensions(currentElement);
    if (!width || !height) return null;

    const clampedU = Math.max(0, Math.min(0.999999, Number(u) || 0));
    const clampedV = Math.max(0, Math.min(0.999999, Number(v) || 0));

    const sx = Math.floor(clampedU * width);
    const sy = Math.floor(clampedV * height);

    sampleCtx.clearRect(0, 0, 1, 1);
    sampleCtx.drawImage(currentElement, sx, sy, 1, 1, 0, 0, 1, 1);
    const { data } = sampleCtx.getImageData(0, 0, 1, 1);
    return [data[0], data[1], data[2]];
  }

  function listTestImages() {
    return testImagesCache.slice();
  }

  function stop() {
    requestSeq++;
    unsubscribe();
    stopWebcam();
    if (currentElement && typeof currentElement.close === 'function') {
      currentElement.close();
    }
    currentElement = null;
  }

  return {
    listTestImages,
    sampleAt,
    stop,
  };
}