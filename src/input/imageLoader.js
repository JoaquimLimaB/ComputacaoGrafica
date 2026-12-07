/**
 * Carregamento de imagens locais (arquivo / drag-and-drop) e imagens de teste
 * descritas em manifest.json, convertidas com createImageBitmap.
 */

const DEFAULT_IMAGES_BASE_URL = './assets/test-images/';

function normalizeBaseUrl(baseUrl) {
  const raw = baseUrl || DEFAULT_IMAGES_BASE_URL;
  return raw.endsWith('/') ? raw : `${raw}/`;
}

/**
 * Carrega um objeto File ou Blob como ImageBitmap.
 * @param {File | Blob} file
 * @returns {Promise<ImageBitmap>}
 */
export async function loadImageFromFile(file) {
  if (!file) {
    throw new Error('Nenhum arquivo de imagem fornecido.');
  }
  return createImageBitmap(file);
}

/**
 * Lê o manifest.json da pasta de imagens de teste.
 * @param {string} [imagesBaseUrl]
 * @returns {Promise<{ images: Array<object | string> }>}
 */
export async function loadManifest(imagesBaseUrl = DEFAULT_IMAGES_BASE_URL) {
  const base = normalizeBaseUrl(imagesBaseUrl);
  const res = await fetch(`${base}manifest.json`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Não foi possível carregar manifest.json (${res.status}).`);
  }
  return res.json();
}

/**
 * Lista os nomes das imagens de teste disponíveis a partir do manifest.json.
 * @param {string} [imagesBaseUrl]
 * @returns {Promise<string[]>}
 */
export async function listTestImages(imagesBaseUrl = DEFAULT_IMAGES_BASE_URL) {
  const manifest = await loadManifest(imagesBaseUrl);
  const list = Array.isArray(manifest.images) ? manifest.images : [];
  return list
    .map((item) => (typeof item === 'string' ? item : item?.name))
    .filter(Boolean);
}

/**
 * Carrega uma imagem de teste específica pelo nome como ImageBitmap.
 * @param {string} name
 * @param {string} [imagesBaseUrl]
 * @returns {Promise<ImageBitmap>}
 */
export async function loadTestImage(name, imagesBaseUrl = DEFAULT_IMAGES_BASE_URL) {
  if (!name) {
    throw new Error('Nome da imagem de teste não informado.');
  }
  const base = normalizeBaseUrl(imagesBaseUrl);
  const res = await fetch(`${base}${encodeURIComponent(name)}`);
  if (!res.ok) {
    throw new Error(`Falha ao baixar imagem de teste "${name}" (${res.status}).`);
  }
  const blob = await res.blob();
  return createImageBitmap(blob);
}