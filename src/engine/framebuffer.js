import { createTexture } from './gl/texture.js';

export function createFBO(gl, width, height) {
  let w = Math.max(1, Math.floor(width));
  let h = Math.max(1, Math.floor(height));

  let texture = createTexture(gl, w, h);
  const fbo = gl.createFramebuffer();

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`Framebuffer incompleto (status: 0x${status.toString(16)})`);
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  return {
    get fbo() { return fbo; },
    get texture() { return texture; },
    get width() { return w; },
    get height() { return h; },
    bind() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, w, h);
    },
    resize(newW, newH) {
      const targetW = Math.max(1, Math.floor(newW));
      const targetH = Math.max(1, Math.floor(newH));
      if (targetW === w && targetH === h) return;

      w = targetW;
      h = targetH;

      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        w,
        h,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null
      );
      gl.bindTexture(gl.TEXTURE_2D, null);
    },
    destroy() {
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(texture);
    }
  };
}

export function createPingPongFBO(gl, width, height) {
  let a = createFBO(gl, width, height);
  let b = createFBO(gl, width, height);

  return {
    get read() { return a; },
    get write() { return b; },
    swap() {
      const temp = a;
      a = b;
      b = temp;
    },
    resize(w, h) {
      a.resize(w, h);
      b.resize(w, h);
    },
    destroy() {
      a.destroy();
      b.destroy();
    }
  };
}