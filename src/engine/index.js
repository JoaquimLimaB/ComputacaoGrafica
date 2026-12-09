import { DEFAULT_STATE } from '../shared/constants.js';
import { createGLContext, getRendererInfo } from './gl/context.js';
import { createPipeline } from './pipeline.js';

export async function loadShaderSources(baseUrl, files) {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const entries = Object.entries(files);

  const loaded = await Promise.all(
    entries.map(async ([key, filename]) => {
      const response = await fetch(`${normalizedBase}${filename}`);
      if (!response.ok) {
        throw new Error(`Falha ao carregar shader "${filename}" (${response.status})`);
      }
      const source = await response.text();
      return [key, source];
    })
  );

  return Object.fromEntries(loaded);
}

export function createEngine({ canvas, shaders }) {
  let gl = createGLContext(canvas);
  let width = canvas.width || 1280;
  let height = canvas.height || 720;
  canvas.width = width;
  canvas.height = height;

  let pipeline = createPipeline(gl, shaders, width, height);
  let currentSource = null;
  let storeRef = null;
  let rafId = null;
  let lastFrameTime = 0;
  let contextLost = false;
  const frameListeners = new Set();
  const singlePixelBuffer = new Uint8Array(4);

  function setSize(w, h) {
    const targetW = Math.max(1, Math.floor(w));
    const targetH = Math.max(1, Math.floor(h));
    if (targetW === width && targetH === height && canvas.width === targetW && canvas.height === targetH) {
      return;
    }

    width = targetW;
    height = targetH;
    canvas.width = width;
    canvas.height = height;

    if (!contextLost && pipeline) {
      pipeline.resize(width, height);
    }
  }

  function setSource(el) {
    currentSource = el;
    if (!contextLost && pipeline) {
      pipeline.setSource(el);
    }
  }

  function renderFrame(state = DEFAULT_STATE) {
    if (contextLost || !pipeline) return;

    if (Array.isArray(state.resolution) && state.resolution.length === 2) {
      const [resW, resH] = state.resolution;
      if (resW !== width || resH !== height) {
        setSize(resW, resH);
      }
    }

    pipeline.render(state);
  }

  function loop(now) {
    if (!storeRef) return;
    rafId = requestAnimationFrame(loop);

    const state = storeRef.get();
    if (document.hidden || state.running === false || contextLost) {
      lastFrameTime = now;
      return;
    }

    const deltaMs = lastFrameTime > 0 ? now - lastFrameTime : 16.67;
    lastFrameTime = now;

    renderFrame(state);

    frameListeners.forEach(cb => cb(deltaMs));
  }

  function start(store) {
    storeRef = store;
    if (rafId !== null) cancelAnimationFrame(rafId);
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    storeRef = null;
  }

  function onFrame(cb) {
    frameListeners.add(cb);
    return () => frameListeners.delete(cb);
  }

  function finish() {
    if (contextLost) return;
    gl.finish();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, singlePixelBuffer);
  }

  function readPixel(x, y) {
    if (contextLost) return [0, 0, 0, 0];
    const px = Math.min(Math.max(0, Math.floor(x)), width - 1);
    // Contrato usa origem no canto superior esquerdo; WebGL usa canto inferior esquerdo
    const py = Math.min(Math.max(0, height - 1 - Math.floor(y)), height - 1);
    const out = new Uint8Array(4);
    gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return [out[0], out[1], out[2], out[3]];
  }

  function readPixels() {
    if (contextLost) return new Uint8Array(width * height * 4);
    const out = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return out;
  }

  function handleContextLost(event) {
    event.preventDefault();
    contextLost = true;
  }

  function handleContextRestored() {
    contextLost = false;
    gl = createGLContext(canvas);
    pipeline = createPipeline(gl, shaders, width, height);
    if (currentSource) {
      pipeline.setSource(currentSource);
    }
  }

  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  function destroy() {
    stop();
    frameListeners.clear();
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    canvas.removeEventListener('webglcontextrestored', handleContextRestored);
    if (pipeline) {
      pipeline.destroy();
      pipeline = null;
    }
  }

  return {
    setSource,
    setSize,
    renderFrame,
    start,
    stop,
    onFrame,
    finish,
    readPixel,
    readPixels,
    getRendererInfo: () => getRendererInfo(gl),
    destroy
  };
}