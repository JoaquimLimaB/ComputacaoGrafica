/**
 * Métrica de recuperação de contraste perceptual em CIELAB (CIE76) para o Bloco 4.
 * Implementa conversão própria sRGB -> Linear -> XYZ (D65) -> CIELAB sem depender do Bloco 2.
 */

export const DEFAULT_CONFUSION_PAIRS = [
  { name: 'vermelho/verde', a: [220, 38, 38], b: [22, 163, 74] },
  { name: 'laranja/verde-oliva', a: [234, 88, 12], b: [128, 128, 0] },
  { name: 'rosa/cinza', a: [236, 72, 153], b: [140, 140, 140] },
  { name: 'azul/roxo', a: [37, 99, 235], b: [126, 34, 206] },
];

export const DEFAULT_DEFICIENCIES = ['protan', 'deutan', 'tritan'];

function srgbChannelToLinear(c8) {
  const c = Math.max(0, Math.min(255, c8)) / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function labF(t) {
  const delta = 6 / 29;
  const threshold = delta * delta * delta;
  return t > threshold ? Math.cbrt(t) : t / (3 * delta * delta) + 4 / 29;
}

/**
 * Converte [r, g, b] (0..255) para [L*, a*, b*] sob iluminante D65.
 * @param {[number, number, number]} rgb
 * @returns {[number, number, number]}
 */
export function rgbToLab(rgb) {
  const rLin = srgbChannelToLinear(rgb[0]);
  const gLin = srgbChannelToLinear(rgb[1]);
  const bLin = srgbChannelToLinear(rgb[2]);

  // sRGB linear -> XYZ (D65)
  const x = 0.4124564 * rLin + 0.3575761 * gLin + 0.1804375 * bLin;
  const y = 0.2126729 * rLin + 0.7151522 * gLin + 0.0721750 * bLin;
  const z = 0.0193339 * rLin + 0.1191920 * gLin + 0.9503041 * bLin;

  // Branco de referência D65
  const xn = 0.95047;
  const yn = 1.00000;
  const zn = 1.08883;

  const fx = labF(x / xn);
  const fy = labF(y / yn);
  const fz = labF(z / zn);

  const L = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const b = 200 * (fy - fz);

  return [L, a, b];
}

/**
 * Distância perceptual CIE76 (Delta E) entre duas cores RGB [r, g, b].
 * @param {[number, number, number]} rgbA
 * @param {[number, number, number]} rgbB
 * @returns {number}
 */
export function deltaECIE76(rgbA, rgbB) {
  const [L1, a1, b1] = rgbToLab(rgbA);
  const [L2, a2, b2] = rgbToLab(rgbB);
  const dL = L1 - L2;
  const da = a1 - a2;
  const db = b1 - b2;
  return Math.sqrt(dL * dL + da * da + db * db);
}

/**
 * Calcula Delta E antes e depois da daltonização e a percentagem de recuperação.
 * @param {{
 *   simulatePixel: (rgb: [number, number, number], deficiency: string, severity: number) => [number, number, number],
 *   daltonizePixel: (rgb: [number, number, number], deficiency: string, severity: number) => [number, number, number],
 *   pairs?: Array<{ name?: string, a: [number, number, number], b: [number, number, number] }>,
 *   deficiencies?: string[],
 *   severity?: number
 * }} params
 * @returns {Array<object>}
 */
export function computeContrastRecovery({
  simulatePixel,
  daltonizePixel,
  pairs = DEFAULT_CONFUSION_PAIRS,
  deficiencies = DEFAULT_DEFICIENCIES,
  severity = 1.0,
}) {
  const rows = [];

  for (const deficiency of deficiencies) {
    for (const pair of pairs) {
      const pairName = pair.name || `${pair.a.join(',')} vs ${pair.b.join(',')}`;

      const simA = simulatePixel(pair.a, deficiency, severity);
      const simB = simulatePixel(pair.b, deficiency, severity);
      const deltaEBefore = deltaECIE76(simA, simB);

      const daltA = daltonizePixel(pair.a, deficiency, severity);
      const daltB = daltonizePixel(pair.b, deficiency, severity);
      const simDaltA = simulatePixel(daltA, deficiency, severity);
      const simDaltB = simulatePixel(daltB, deficiency, severity);
      const deltaEAfter = deltaECIE76(simDaltA, simDaltB);

      const recoveryPct =
        deltaEBefore > 1e-6
          ? ((deltaEAfter - deltaEBefore) / deltaEBefore) * 100
          : deltaEAfter > 0
            ? 100
            : 0;

      rows.push({
        deficiency,
        par: pairName,
        delta_e_antes: Number(deltaEBefore.toFixed(4)),
        delta_e_depois: Number(deltaEAfter.toFixed(4)),
        recuperacao_pct: Number(recoveryPct.toFixed(2)),
      });
    }
  }

  return rows;
}