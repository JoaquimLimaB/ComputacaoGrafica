// src/color/math/cpuFilters.js
// Bloco 2 — Núcleo Matemático e Shaders
//
// Espelho em JavaScript puro dos shaders GLSL (mesmas contas, mesma ordem
// de operações), para o caminho CPU (Bloco 4) e para a validação de
// equivalência GPU x CPU (tests.html). Sem alocação de objetos dentro dos
// laços por pixel — só números soltos — para não pressionar o GC em
// imagens grandes (720p/1080p).
//
// API exigida pelo contrato (ver especificação técnica, seção 3):
//   cpuFilters.simulatePixel(rgb, deficiency, severity) -> [r,g,b]
//   cpuFilters.daltonizePixel(rgb, deficiency, severity) -> [r,g,b]
//   cpuFilters.simulateImageData(imgData, deficiency, severity)   // in-place
//   cpuFilters.daltonizeImageData(imgData, deficiency, severity)  // in-place
//   cpuFilters.blur5x5ImageData(imgData, radius)                  // separável
//   cpuFilters.blur5x5FullImageData(imgData)                      // 25 taps

import { RGB_TO_LMS, LMS_TO_RGB, DEFICIENCY_MATRICES, ADJUSTMENT_MATRICES } from './colorMatrices.js';
import { SRGB_TO_LINEAR_LUT, linearToSrgb255Scalar } from './colorSpace.js';

function assertDeficiency(deficiency) {
  if (!DEFICIENCY_MATRICES[deficiency]) {
    throw new Error(`deficiency inválida: ${deficiency} (use protan | deutan | tritan)`);
  }
}

// --- API por pixel (arrays pequenos; usada pelo inspetor de pixel da UI) ---

function simulatePixel(rgb, deficiency, severity) {
  assertDeficiency(deficiency);
  const lin0 = SRGB_TO_LINEAR_LUT[rgb[0]];
  const lin1 = SRGB_TO_LINEAR_LUT[rgb[1]];
  const lin2 = SRGB_TO_LINEAR_LUT[rgb[2]];

  const [simLin0, simLin1, simLin2] = simulateLinearTriple(lin0, lin1, lin2, deficiency, severity);

  return [
    linearToSrgb255Scalar(simLin0),
    linearToSrgb255Scalar(simLin1),
    linearToSrgb255Scalar(simLin2),
  ];
}

function daltonizePixel(rgb, deficiency, severity) {
  assertDeficiency(deficiency);
  const lin0 = SRGB_TO_LINEAR_LUT[rgb[0]];
  const lin1 = SRGB_TO_LINEAR_LUT[rgb[1]];
  const lin2 = SRGB_TO_LINEAR_LUT[rgb[2]];

  const [simLin0, simLin1, simLin2] = simulateLinearTriple(lin0, lin1, lin2, deficiency, severity);
  const adj = ADJUSTMENT_MATRICES[deficiency];

  const err0 = lin0 - simLin0;
  const err1 = lin1 - simLin1;
  const err2 = lin2 - simLin2;

  const corr0 = lin0 + (adj[0][0] * err0 + adj[0][1] * err1 + adj[0][2] * err2);
  const corr1 = lin1 + (adj[1][0] * err0 + adj[1][1] * err1 + adj[1][2] * err2);
  const corr2 = lin2 + (adj[2][0] * err0 + adj[2][1] * err1 + adj[2][2] * err2);

  return [
    linearToSrgb255Scalar(corr0),
    linearToSrgb255Scalar(corr1),
    linearToSrgb255Scalar(corr2),
  ];
}

/** Núcleo comum a simulatePixel/daltonizePixel e às versões ImageData:
 * recebe 3 escalares em linear e devolve a tripla simulada (mix por
 * severidade já aplicado). Mantido fora de objetos/arrays extras. */
function simulateLinearTriple(lin0, lin1, lin2, deficiency, severity) {
  const def = DEFICIENCY_MATRICES[deficiency];

  const lms0 = RGB_TO_LMS[0][0] * lin0 + RGB_TO_LMS[0][1] * lin1 + RGB_TO_LMS[0][2] * lin2;
  const lms1 = RGB_TO_LMS[1][0] * lin0 + RGB_TO_LMS[1][1] * lin1 + RGB_TO_LMS[1][2] * lin2;
  const lms2 = RGB_TO_LMS[2][0] * lin0 + RGB_TO_LMS[2][1] * lin1 + RGB_TO_LMS[2][2] * lin2;

  const lmsSim0 = def[0][0] * lms0 + def[0][1] * lms1 + def[0][2] * lms2;
  const lmsSim1 = def[1][0] * lms0 + def[1][1] * lms1 + def[1][2] * lms2;
  const lmsSim2 = def[2][0] * lms0 + def[2][1] * lms1 + def[2][2] * lms2;

  const rgbSim0 = LMS_TO_RGB[0][0] * lmsSim0 + LMS_TO_RGB[0][1] * lmsSim1 + LMS_TO_RGB[0][2] * lmsSim2;
  const rgbSim1 = LMS_TO_RGB[1][0] * lmsSim0 + LMS_TO_RGB[1][1] * lmsSim1 + LMS_TO_RGB[1][2] * lmsSim2;
  const rgbSim2 = LMS_TO_RGB[2][0] * lmsSim0 + LMS_TO_RGB[2][1] * lmsSim1 + LMS_TO_RGB[2][2] * lmsSim2;

  return [
    lin0 + (rgbSim0 - lin0) * severity,
    lin1 + (rgbSim1 - lin1) * severity,
    lin2 + (rgbSim2 - lin2) * severity,
  ];
}

// --- API em ImageData (caminho CPU do Bloco 4; aplica em todos os pixels) ---

function simulateImageData(imgData, deficiency, severity) {
  assertDeficiency(deficiency);
  const data = imgData.data;
  const def = DEFICIENCY_MATRICES[deficiency];

  for (let i = 0; i < data.length; i += 4) {
    const lin0 = SRGB_TO_LINEAR_LUT[data[i]];
    const lin1 = SRGB_TO_LINEAR_LUT[data[i + 1]];
    const lin2 = SRGB_TO_LINEAR_LUT[data[i + 2]];

    const lms0 = RGB_TO_LMS[0][0] * lin0 + RGB_TO_LMS[0][1] * lin1 + RGB_TO_LMS[0][2] * lin2;
    const lms1 = RGB_TO_LMS[1][0] * lin0 + RGB_TO_LMS[1][1] * lin1 + RGB_TO_LMS[1][2] * lin2;
    const lms2 = RGB_TO_LMS[2][0] * lin0 + RGB_TO_LMS[2][1] * lin1 + RGB_TO_LMS[2][2] * lin2;

    const lmsSim0 = def[0][0] * lms0 + def[0][1] * lms1 + def[0][2] * lms2;
    const lmsSim1 = def[1][0] * lms0 + def[1][1] * lms1 + def[1][2] * lms2;
    const lmsSim2 = def[2][0] * lms0 + def[2][1] * lms1 + def[2][2] * lms2;

    const rgbSim0 = LMS_TO_RGB[0][0] * lmsSim0 + LMS_TO_RGB[0][1] * lmsSim1 + LMS_TO_RGB[0][2] * lmsSim2;
    const rgbSim1 = LMS_TO_RGB[1][0] * lmsSim0 + LMS_TO_RGB[1][1] * lmsSim1 + LMS_TO_RGB[1][2] * lmsSim2;
    const rgbSim2 = LMS_TO_RGB[2][0] * lmsSim0 + LMS_TO_RGB[2][1] * lmsSim1 + LMS_TO_RGB[2][2] * lmsSim2;

    const outLin0 = lin0 + (rgbSim0 - lin0) * severity;
    const outLin1 = lin1 + (rgbSim1 - lin1) * severity;
    const outLin2 = lin2 + (rgbSim2 - lin2) * severity;

    data[i] = linearToSrgb255Scalar(outLin0);
    data[i + 1] = linearToSrgb255Scalar(outLin1);
    data[i + 2] = linearToSrgb255Scalar(outLin2);
    // alpha (i+3) não é tocado
  }
  return imgData;
}

function daltonizeImageData(imgData, deficiency, severity) {
  assertDeficiency(deficiency);
  const data = imgData.data;
  const def = DEFICIENCY_MATRICES[deficiency];
  const adj = ADJUSTMENT_MATRICES[deficiency];

  for (let i = 0; i < data.length; i += 4) {
    const lin0 = SRGB_TO_LINEAR_LUT[data[i]];
    const lin1 = SRGB_TO_LINEAR_LUT[data[i + 1]];
    const lin2 = SRGB_TO_LINEAR_LUT[data[i + 2]];

    const lms0 = RGB_TO_LMS[0][0] * lin0 + RGB_TO_LMS[0][1] * lin1 + RGB_TO_LMS[0][2] * lin2;
    const lms1 = RGB_TO_LMS[1][0] * lin0 + RGB_TO_LMS[1][1] * lin1 + RGB_TO_LMS[1][2] * lin2;
    const lms2 = RGB_TO_LMS[2][0] * lin0 + RGB_TO_LMS[2][1] * lin1 + RGB_TO_LMS[2][2] * lin2;

    const lmsSim0 = def[0][0] * lms0 + def[0][1] * lms1 + def[0][2] * lms2;
    const lmsSim1 = def[1][0] * lms0 + def[1][1] * lms1 + def[1][2] * lms2;
    const lmsSim2 = def[2][0] * lms0 + def[2][1] * lms1 + def[2][2] * lms2;

    const rgbSim0 = LMS_TO_RGB[0][0] * lmsSim0 + LMS_TO_RGB[0][1] * lmsSim1 + LMS_TO_RGB[0][2] * lmsSim2;
    const rgbSim1 = LMS_TO_RGB[1][0] * lmsSim0 + LMS_TO_RGB[1][1] * lmsSim1 + LMS_TO_RGB[1][2] * lmsSim2;
    const rgbSim2 = LMS_TO_RGB[2][0] * lmsSim0 + LMS_TO_RGB[2][1] * lmsSim1 + LMS_TO_RGB[2][2] * lmsSim2;

    const simLin0 = lin0 + (rgbSim0 - lin0) * severity;
    const simLin1 = lin1 + (rgbSim1 - lin1) * severity;
    const simLin2 = lin2 + (rgbSim2 - lin2) * severity;

    const err0 = lin0 - simLin0;
    const err1 = lin1 - simLin1;
    const err2 = lin2 - simLin2;

    const corr0 = lin0 + (adj[0][0] * err0 + adj[0][1] * err1 + adj[0][2] * err2);
    const corr1 = lin1 + (adj[1][0] * err0 + adj[1][1] * err1 + adj[1][2] * err2);
    const corr2 = lin2 + (adj[2][0] * err0 + adj[2][1] * err1 + adj[2][2] * err2);

    data[i] = linearToSrgb255Scalar(corr0);
    data[i + 1] = linearToSrgb255Scalar(corr1);
    data[i + 2] = linearToSrgb255Scalar(corr2);
  }
  return imgData;
}

// --- Blur 5x5 (baixa visão) ---

const BINOMIAL_5 = [1 / 16, 4 / 16, 6 / 16, 4 / 16, 1 / 16];

/** Gaussiana separável (2 passadas: horizontal depois vertical) — é o que
 * roda em tempo real no caminho CPU. `radius` escala o espaçamento entre
 * taps (em pixels); radius=1 é o kernel 5x5 "padrão". */
function blur5x5ImageData(imgData, radius) {
  const { width, height, data } = imgData;
  const r = Math.max(1, Math.round(radius || 1));
  const temp = new Uint8ClampedArray(data.length);

  // passada horizontal: data -> temp
  for (let y = 0; y < height; y++) {
    const rowBase = y * width;
    for (let x = 0; x < width; x++) {
      let sum0 = 0, sum1 = 0, sum2 = 0;
      for (let k = -2; k <= 2; k++) {
        let sx = x + k * r;
        if (sx < 0) sx = 0;
        else if (sx >= width) sx = width - 1;
        const idx = (rowBase + sx) * 4;
        const w = BINOMIAL_5[k + 2];
        sum0 += data[idx] * w;
        sum1 += data[idx + 1] * w;
        sum2 += data[idx + 2] * w;
      }
      const outIdx = (rowBase + x) * 4;
      temp[outIdx] = sum0;
      temp[outIdx + 1] = sum1;
      temp[outIdx + 2] = sum2;
      temp[outIdx + 3] = data[outIdx + 3];
    }
  }

  // passada vertical: temp -> data
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      let sum0 = 0, sum1 = 0, sum2 = 0;
      for (let k = -2; k <= 2; k++) {
        let sy = y + k * r;
        if (sy < 0) sy = 0;
        else if (sy >= height) sy = height - 1;
        const idx = (sy * width + x) * 4;
        const w = BINOMIAL_5[k + 2];
        sum0 += temp[idx] * w;
        sum1 += temp[idx + 1] * w;
        sum2 += temp[idx + 2] * w;
      }
      const outIdx = (y * width + x) * 4;
      data[outIdx] = sum0;
      data[outIdx + 1] = sum1;
      data[outIdx + 2] = sum2;
      // alpha já está correto em data (não foi tocado)
    }
  }
  return imgData;
}

/** Kernel 5x5 completo (25 taps, produto externo do kernel binomial),
 * só para comparação de desempenho/qualidade no artigo — não é o caminho
 * usado em tempo real. */
function blur5x5FullImageData(imgData) {
  const { width, height, data } = imgData;
  const temp = new Uint8ClampedArray(data.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum0 = 0, sum1 = 0, sum2 = 0;
      for (let ky = -2; ky <= 2; ky++) {
        let sy = y + ky;
        if (sy < 0) sy = 0;
        else if (sy >= height) sy = height - 1;
        const wy = BINOMIAL_5[ky + 2];
        for (let kx = -2; kx <= 2; kx++) {
          let sx = x + kx;
          if (sx < 0) sx = 0;
          else if (sx >= width) sx = width - 1;
          const w = wy * BINOMIAL_5[kx + 2];
          const idx = (sy * width + sx) * 4;
          sum0 += data[idx] * w;
          sum1 += data[idx + 1] * w;
          sum2 += data[idx + 2] * w;
        }
      }
      const outIdx = (y * width + x) * 4;
      temp[outIdx] = sum0;
      temp[outIdx + 1] = sum1;
      temp[outIdx + 2] = sum2;
      temp[outIdx + 3] = data[outIdx + 3];
    }
  }
  data.set(temp);
  return imgData;
}

export const cpuFilters = {
  simulatePixel,
  daltonizePixel,
  simulateImageData,
  daltonizeImageData,
  blur5x5ImageData,
  blur5x5FullImageData,
};
