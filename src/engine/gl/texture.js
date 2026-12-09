let bitmapCanvas = null;
let bitmapCtx = null;

function prepareUploadSource(el) {
  if (typeof ImageBitmap !== 'undefined' && el instanceof ImageBitmap) {
    if (!bitmapCanvas) {
      bitmapCanvas = document.createElement('canvas');
      bitmapCtx = bitmapCanvas.getContext('2d');
    }
    if (bitmapCanvas.width !== el.width || bitmapCanvas.height !== el.height) {
      bitmapCanvas.width = el.width;
      bitmapCanvas.height = el.height;
    }
    bitmapCtx.clearRect(0, 0, el.width, el.height);
    bitmapCtx.drawImage(el, 0, 0);
    return bitmapCanvas;
  }
  return el;
}

export function createTexture(gl, width = 1, height = 1) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);

  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null
  );

  gl.bindTexture(gl.TEXTURE_2D, null);
  return texture;
}

export function getSourceDimensions(el) {
  if (!el) return { width: 0, height: 0 };
  if (el instanceof HTMLVideoElement) {
    return { width: el.videoWidth, height: el.videoHeight };
  }
  if (el instanceof HTMLImageElement) {
    return { width: el.naturalWidth || el.width, height: el.naturalHeight || el.height };
  }
  return { width: el.width || 0, height: el.height || 0 };
}

export function uploadSourceTexture(gl, texture, el) {
  const { width, height } = getSourceDimensions(el);
  if (!width || !height) return false;

  const uploadSource = prepareUploadSource(el);

  gl.bindTexture(gl.TEXTURE_2D, texture);
  // Flip Y ativo SOMENTE na textura da fonte externa
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, uploadSource);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.bindTexture(gl.TEXTURE_2D, null);

  return true;
}