export function createGLContext(canvas) {
  if (!canvas) {
    throw new Error('Canvas não fornecido para inicialização do WebGL2.');
  }

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true
  });

  if (!gl) {
    throw new Error(
      'WebGL2 não é suportado neste navegador ou dispositivo. Verifique a aceleração de hardware.'
    );
  }

  return gl;
}

export function getRendererInfo(gl) {
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  if (debugInfo) {
    return gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
  }
  return gl.getParameter(gl.RENDERER) || 'GPU desconhecida';
}