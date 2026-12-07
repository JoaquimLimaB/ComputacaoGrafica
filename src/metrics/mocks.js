/**
 * Mocks isolados para testar cpuPath.js, benchmark.js e contrastRecovery.js
 * sem depender dos Blocos 1, 2 ou 3.
 */

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Filtro falso previsível: zera o canal R na simulação para protanopia/deutanopia,
 * ou o canal B na tritanopia, e aplica deslocamento simples na daltonização.
 */
export const mockFilters = {
  simulatePixel(rgb, deficiency = 'deutan', severity = 1.0) {
    const [r, g, b] = rgb;
    if (deficiency === 'tritan') {
      return [r, g, clampByte(b * (1 - severity))];
    }
    return [clampByte(r * (1 - severity)), g, b];
  },

  daltonizePixel(rgb, deficiency = 'deutan', severity = 1.0) {
    const [r, g, b] = rgb;
    if (deficiency === 'tritan') {
      return [clampByte(r + 40 * severity), g, b];
    }
    // Empurra diferença de R para B para tornar perceptível sob simulação R-reduzida
    const delta = Math.max(0, r - g) * 0.6 * severity;
    return [r, g, clampByte(b + delta)];
  },

  simulateImageData(imgData, deficiency = 'deutan', severity = 1.0) {
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const [nr, ng, nb] = this.simulatePixel([d[i], d[i + 1], d[i + 2]], deficiency, severity);
      d[i] = nr;
      d[i + 1] = ng;
      d[i + 2] = nb;
    }
  },

  daltonizeImageData(imgData, deficiency = 'deutan', severity = 1.0) {
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const [nr, ng, nb] = this.daltonizePixel([d[i], d[i + 1], d[i + 2]], deficiency, severity);
      d[i] = nr;
      d[i + 1] = ng;
      d[i + 2] = nb;
    }
  },

  blur5x5ImageData(imgData) {
    // Filtro falso de inversão simples para diferenciar visualmente na demo isolada
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
  },
};

function busyWaitMs(ms) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // Espera ativa intencional no mock para validar tempos de benchmark
  }
}

/**
 * Backends falsos com tempos previsíveis (~5 ms no lento e ~1 ms no rápido).
 */
export function createMockBackends() {
  return {
    cpu_lento_mock: {
      setup(_w, _h) {},
      runFrame(_filterName) {
        busyWaitMs(5);
      },
      finish() {},
    },
    gpu_rapido_mock: {
      setup(_w, _h) {},
      runFrame(_filterName) {
        busyWaitMs(1);
      },
      finish() {},
    },
  };
}