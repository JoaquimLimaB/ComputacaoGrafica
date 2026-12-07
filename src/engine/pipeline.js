import { DEFICIENCY, VIEW_MODE } from '../shared/constants.js';
import { createShaderProgram } from './gl/shaderProgram.js';
import { createFullscreenQuad } from './gl/fullscreenQuad.js';
import { createTexture, uploadSourceTexture } from './gl/texture.js';
import { createFBO, createPingPongFBO } from './framebuffer.js';

export function createPipeline(gl, shaders, initialWidth, initialHeight) {
  let width = initialWidth;
  let height = initialHeight;

  const quad = createFullscreenQuad(gl);
  const texSrc = createTexture(gl, width, height);

  const fboSim = createFBO(gl, width, height);
  const fboCorr = createFBO(gl, width, height);
  const blurPingPong = createPingPongFBO(gl, width, height);

  const progSimulate = createShaderProgram(gl, shaders.vert, shaders.simulate, 'simulate');
  const progDaltonize = createShaderProgram(gl, shaders.vert, shaders.daltonize, 'daltonize');
  const progBlur = createShaderProgram(gl, shaders.vert, shaders.blur, 'blur');
  const progCompose = createShaderProgram(gl, shaders.vert, shaders.compose, 'compose');

  let currentSource = null;
  let hasUploadedImage = false;
  let lastVideoTime = -1;
  let newVideoFrameReady = false;
  let videoFrameCallbackId = null;

  function scheduleVideoFrame(video) {
    if (typeof video.requestVideoFrameCallback !== 'function') return;
    videoFrameCallbackId = video.requestVideoFrameCallback(() => {
      newVideoFrameReady = true;
      if (currentSource === video) {
        scheduleVideoFrame(video);
      }
    });
  }

  function setSource(el) {
    if (
      currentSource instanceof HTMLVideoElement &&
      typeof currentSource.cancelVideoFrameCallback === 'function' &&
      videoFrameCallbackId !== null
    ) {
      currentSource.cancelVideoFrameCallback(videoFrameCallbackId);
      videoFrameCallbackId = null;
    }

    currentSource = el;
    hasUploadedImage = false;
    lastVideoTime = -1;
    newVideoFrameReady = true;

    if (el instanceof HTMLVideoElement) {
      scheduleVideoFrame(el);
    }
  }

  function syncSourceTexture() {
    if (!currentSource) return;

    if (currentSource instanceof HTMLVideoElement) {
      if (currentSource.readyState < currentSource.HAVE_CURRENT_DATA) return;

      const usesCallback = typeof currentSource.requestVideoFrameCallback === 'function';
      if (usesCallback) {
        if (!newVideoFrameReady) return;
        if (uploadSourceTexture(gl, texSrc, currentSource)) {
          newVideoFrameReady = false;
        }
      } else if (currentSource.currentTime !== lastVideoTime) {
        if (uploadSourceTexture(gl, texSrc, currentSource)) {
          lastVideoTime = currentSource.currentTime;
        }
      }
    } else if (!hasUploadedImage) {
      if (uploadSourceTexture(gl, texSrc, currentSource)) {
        hasUploadedImage = true;
      }
    }
  }

  function resize(newW, newH) {
    const targetW = Math.max(1, Math.floor(newW));
    const targetH = Math.max(1, Math.floor(newH));
    if (targetW === width && targetH === height) return;

    width = targetW;
    height = targetH;

    fboSim.resize(width, height);
    fboCorr.resize(width, height);
    blurPingPong.resize(width, height);
  }

  function render(state) {
    syncSourceTexture();

    const viewModeInt = VIEW_MODE[state.viewMode] ?? VIEW_MODE.split3;
    const deficiencyInt = DEFICIENCY[state.deficiency] ?? DEFICIENCY.deutan;
    const severity = state.severity ?? 1.0;

    // 1. Passe de Simulação (apenas se split3 ou sim)
    if (viewModeInt === VIEW_MODE.split3 || viewModeInt === VIEW_MODE.sim) {
      fboSim.bind();
      progSimulate.use();
      progSimulate.setTexture('u_tex', texSrc, 0);
      progSimulate.setInt('u_deficiency', deficiencyInt);
      progSimulate.setFloat('u_severity', severity);
      quad.draw();
    }

    // 2. Passe de Daltonização (apenas se split3 ou corr)
    if (viewModeInt === VIEW_MODE.split3 || viewModeInt === VIEW_MODE.corr) {
      fboCorr.bind();
      progDaltonize.use();
      progDaltonize.setTexture('u_tex', texSrc, 0);
      progDaltonize.setInt('u_deficiency', deficiencyInt);
      progDaltonize.setFloat('u_severity', severity);
      quad.draw();
    }

    // 3. Passe de Baixa Visão (Blur H + V em ping-pong sobre o resultado simulado)
    let simTextureForCompose = fboSim.texture;
    const blurEnabled = Boolean(state.lowVision?.enabled);

    if (blurEnabled && (viewModeInt === VIEW_MODE.split3 || viewModeInt === VIEW_MODE.sim)) {
      const radius = state.lowVision?.radius ?? 1.0;
      const texelX = 1.0 / width;
      const texelY = 1.0 / height;

      // Passada Horizontal: fboSim -> blurPingPong.write
      blurPingPong.write.bind();
      progBlur.use();
      progBlur.setTexture('u_tex', fboSim.texture, 0);
      progBlur.setVec2('u_texelSize', texelX, texelY);
      progBlur.setVec2('u_direction', 1.0, 0.0);
      progBlur.setFloat('u_radius', radius);
      quad.draw();
      blurPingPong.swap();

      // Passada Vertical: blurPingPong.read -> blurPingPong.write
      blurPingPong.write.bind();
      progBlur.setTexture('u_tex', blurPingPong.read.texture, 0);
      progBlur.setVec2('u_texelSize', texelX, texelY);
      progBlur.setVec2('u_direction', 0.0, 1.0);
      progBlur.setFloat('u_radius', radius);
      quad.draw();
      blurPingPong.swap();

      simTextureForCompose = blurPingPong.read.texture;
    }

    // 4. Composição final no canvas (framebuffer padrão)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);

    progCompose.use();
    progCompose.setTexture('u_texOriginal', texSrc, 0);
    progCompose.setTexture('u_texSim', simTextureForCompose, 1);
    progCompose.setTexture('u_texCorr', fboCorr.texture, 2);

    const splitA = state.split?.a ?? 0.33;
    const splitB = state.split?.b ?? 0.66;
    progCompose.setVec2('u_split', splitA, splitB);
    progCompose.setInt('u_viewMode', viewModeInt);
    progCompose.setFloat('u_dividerWidth', 3.0 / width);
    quad.draw();
  }

  function destroy() {
    quad.destroy();
    gl.deleteTexture(texSrc);
    fboSim.destroy();
    fboCorr.destroy();
    blurPingPong.destroy();
    progSimulate.destroy();
    progDaltonize.destroy();
    progBlur.destroy();
    progCompose.destroy();
  }

  return {
    setSource,
    resize,
    render,
    destroy
  };
}