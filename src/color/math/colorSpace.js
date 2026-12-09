// src/color/math/colorSpace.js
// Bloco 2 — Núcleo Matemático e Shaders
//
// sRGB <-> linear, RGB -> Lab (D65) e Delta-E (CIE76), usados pela
// validação numérica (tests.html / docs/math-notes.md) e disponíveis para
// quem mais precisar. Código puro, sem dependência de outros blocos.

import { mulMat3Vec3 } from './colorMatrices.js';

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function srgbToLinearScalar(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgbScalar(c) {
  const cc = clamp01(c);
  return cc <= 0.0031308 ? 12.92 * cc : 1.055 * Math.pow(cc, 1 / 2.4) - 0.055;
}

// LUT de 256 entradas (uma por valor de canal 0..255) para sRGB -> linear.
// Pré-calculada uma única vez; cpuFilters.js reaproveita para não chamar
// Math.pow por pixel.
export const SRGB_TO_LINEAR_LUT = (() => {
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) lut[i] = srgbToLinearScalar(i / 255);
  return lut;
})();

export function srgb255ToLinear(rgb255) {
  return [
    SRGB_TO_LINEAR_LUT[rgb255[0]],
    SRGB_TO_LINEAR_LUT[rgb255[1]],
    SRGB_TO_LINEAR_LUT[rgb255[2]],
  ];
}

export function linearToSrgb255Scalar(c) {
  return Math.round(clamp01(linearToSrgbScalar(c)) * 255);
}

export function linearToSrgb255(lin) {
  return [
    linearToSrgb255Scalar(lin[0]),
    linearToSrgb255Scalar(lin[1]),
    linearToSrgb255Scalar(lin[2]),
  ];
}

// --- RGB linear -> XYZ (sRGB primaries, D65) -> Lab ---
// Usado só para a métrica de recuperação de contraste (ΔE) na validação
// deste bloco. O Bloco 4 implementa a sua própria versão de RGB->Lab,
// isolada, para não depender deste arquivo (ver especificação, item 4.7).
const M_LINEAR_RGB_TO_XYZ = [
  [0.4124564, 0.3575761, 0.1804375],
  [0.2126729, 0.7151522, 0.072175],
  [0.0193339, 0.119192, 0.9503041],
];
const WHITE_D65 = [0.95047, 1.0, 1.08883];

function labF(t) {
  const delta = 6 / 29;
  return t > delta * delta * delta
    ? Math.cbrt(t)
    : t / (3 * delta * delta) + 4 / 29;
}

export function rgb255ToLab(rgb255) {
  const lin = srgb255ToLinear(rgb255);
  const xyz = mulMat3Vec3(M_LINEAR_RGB_TO_XYZ, lin);
  const fx = labF(xyz[0] / WHITE_D65[0]);
  const fy = labF(xyz[1] / WHITE_D65[1]);
  const fz = labF(xyz[2] / WHITE_D65[2]);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Delta-E (CIE76) — distância euclidiana simples em Lab. Suficiente para
 * comparar pares de cores confundíveis (o guia explicitamente permite). */
export function deltaE76(lab1, lab2) {
  const dl = lab1[0] - lab2[0];
  const da = lab1[1] - lab2[1];
  const db = lab1[2] - lab2[2];
  return Math.sqrt(dl * dl + da * da + db * db);
}
