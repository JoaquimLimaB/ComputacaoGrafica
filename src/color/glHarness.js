// src/color/glHarness.js
// Mini-harness WebGL2 PRÓPRIO do Bloco 2 — usado só por playground.html e
// tests.html, para rodar e validar os shaders sem depender do motor do
// Bloco 1 (que só existe depois da costura). Não é o motor final: é
// deliberadamente pequeno (sem FBOs de produção, sem pipeline de passes
// configurável) — só o necessário para compilar, desenhar um quad e ler
// pixels de volta.

export function createGL2(canvas) {
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true });
  if (!gl) throw new Error('WebGL2 não suportado neste navegador.');
  return gl;
}

export async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Falha ao buscar ${url}: ${res.status}`);
  return res.text();
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    const kind = type === gl.VERTEX_SHADER ? 'vertex' : 'fragment';
    throw new Error(`Erro de compilação (${kind}):\n${log}`);
  }
  return shader;
}

/** Compila e linka um programa a partir de código-fonte GLSL (strings).
 * Devolve { program, uniforms } com um cache de localização de uniforms. */
export function createProgram(gl, vertSrc, fragSrc) {
  const vs = compile(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragSrc);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    throw new Error(`Erro de link do programa:\n${log}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  const uniformCache = new Map();
  const uniform = (name) => {
    if (!uniformCache.has(name)) {
      uniformCache.set(name, gl.getUniformLocation(program, name));
    }
    return uniformCache.get(name);
  };
  return { program, uniform };
}

/** VAO de um quad de tela cheia (2 triângulos), a_position na location 0. */
export function createFullscreenQuad(gl) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const verts = new Float32Array([
    -1, -1, 1, -1, -1, 1,
    -1, 1, 1, -1, 1, 1,
  ]);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return { vao, draw: () => { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 6); } };
}

export function createTextureFromSource(gl, source, { flipY = false } = {}) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

export function createEmptyTexture(gl, w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

export function createFBO(gl, w, h) {
  const tex = createEmptyTexture(gl, w, h);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`FBO incompleto: 0x${status.toString(16)}`);
  }
  return { fbo, tex, w, h };
}

/** Gera uma imagem de teste procedural (sem depender de assets do Bloco 4):
 * faixas de cor + um degradê de cinza, ideal para ver o efeito da
 * simulação/daltonização nos três canais e conferir a preservação do cinza. */
export function buildTestImageCanvas(w = 512, h = 288) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  const bands = [
    ['#e8112d', 'Vermelho'],
    ['#1e9e46', 'Verde'],
    ['#2060e8', 'Azul'],
    ['#f0a400', 'Laranja'],
    ['#8a5bd6', 'Roxo'],
  ];
  const bandW = w / bands.length;
  bands.forEach(([color], i) => {
    ctx.fillStyle = color;
    ctx.fillRect(i * bandW, 0, bandW, h * 0.55);
  });

  // degradê de cinza na parte de baixo (verifica preservação do cinza)
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#000000');
  grad.addColorStop(1, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, h * 0.55 - 18, w, 18);
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.fillText('imagem de teste do Bloco 2 (gerada por canvas, sem depender do Bloco 4)', 8, h * 0.55 - 5);

  return c;
}
