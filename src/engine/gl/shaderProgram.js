function formatShaderLog(source, log) {
  const numberedSource = source
    .split('\n')
    .map((line, idx) => `${String(idx + 1).padStart(3, ' ')} | ${line}`)
    .join('\n');
  return `Erro de compilação GLSL:\n${log}\n\nCódigo-fonte:\n${numberedSource}`;
}

function compileShader(gl, type, source, label = 'shader') {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || 'Sem detalhes do driver.';
    gl.deleteShader(shader);
    throw new Error(`[${label}] ${formatShaderLog(source, log)}`);
  }

  return shader;
}

export function createShaderProgram(gl, vertSource, fragSource, label = 'program') {
  const vertShader = compileShader(gl, gl.VERTEX_SHADER, vertSource, `${label}.vert`);
  const fragShader = compileShader(gl, gl.FRAGMENT_SHADER, fragSource, `${label}.frag`);

  const program = gl.createProgram();
  gl.attachShader(program, vertShader);
  gl.attachShader(program, fragShader);
  gl.linkProgram(program);

  // Shaders individuais já podem ser marcados para exclusão após o link
  gl.deleteShader(vertShader);
  gl.deleteShader(fragShader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`[${label}] Erro ao linkar programa WebGL2:\n${log}`);
  }

  const uniformCache = new Map();

  function getLocation(name) {
    if (!uniformCache.has(name)) {
      uniformCache.set(name, gl.getUniformLocation(program, name));
    }
    return uniformCache.get(name);
  }

  return {
    program,
    use() {
      gl.useProgram(program);
    },
    setInt(name, value) {
      const loc = getLocation(name);
      if (loc !== null) gl.uniform1i(loc, value);
    },
    setFloat(name, value) {
      const loc = getLocation(name);
      if (loc !== null) gl.uniform1f(loc, value);
    },
    setVec2(name, x, y) {
      const loc = getLocation(name);
      if (loc !== null) gl.uniform2f(loc, x, y);
    },
    setTexture(name, texture, unit) {
      const loc = getLocation(name);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      if (loc !== null) gl.uniform1i(loc, unit);
    },
    destroy() {
      gl.deleteProgram(program);
      uniformCache.clear();
    }
  };
}