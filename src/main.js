import { createStore } from './shared/store.js';
import { DEFAULT_STATE, SHADER_FILES, BENCH_FILTERS } from './shared/constants.js';
import { createEngine, loadShaderSources } from './engine/index.js';
import { cpuFilters } from './color/math/cpuFilters.js';
import { createUI } from './ui/index.js';
import { createSourceManager } from './input/sourceManager.js';
import { createCpuPath } from './metrics/cpuPath.js';
import { runBenchmark, createBenchmarkPanel } from './metrics/benchmark.js';
import { computeContrastRecovery } from './metrics/contrastRecovery.js';

const store = createStore(DEFAULT_STATE);

const canvas = document.getElementById('glCanvas');
const cpuCanvas = document.getElementById('cpuCanvas');

// Carrega os shaders reais do Bloco 2 a partir da raiz do projeto
const shaders = await loadShaderSources('./src/color/shaders/', SHADER_FILES);

// Inicializa o motor WebGL2 (Bloco 1) e o caminho CPU (Bloco 4 + Bloco 2)
const engine = createEngine({ canvas, shaders });
const cpuPath = createCpuPath({ filters: cpuFilters, outCanvas: cpuCanvas });

// Inicializa o gerenciador de webcam e imagens de teste (Bloco 4)
const sources = createSourceManager({
  store,
  imagesBaseUrl: './assets/test-images/',
  onSource: el => {
    engine.setSource(el);
    cpuPath.setSource(el);

    const s = store.get();
    if (s.backend === 'cpu') {
      cpuPath.setSize(s.resolution[0], s.resolution[1]);
      cpuPath.renderFrame(s);
    }
  }
});

// Inicializa a interface interativa e o inspetor de pixel (Bloco 3)
const ui = createUI({
  root: document.getElementById('app-ui'),
  canvas,
  store,
  services: {
    listTestImages: sources.listTestImages,
    sampleColors(u, v) {
      const s = store.get();
      const o = sources.sampleAt(u, v);
      if (!o) return null;

      return {
        original: o,
        simulated: cpuFilters.simulatePixel(o, s.deficiency, s.severity),
        corrected: cpuFilters.daltonizePixel(o, s.deficiency, s.severity)
      };
    }
  }
});

// Alimenta o contador de FPS do HUD a cada quadro desenhado pela GPU
engine.onFrame(dt => ui.reportFrame(dt));

// Configuração dos backends para o benchmark síncrono (Bloco 4)
const benchState = filterName => ({
  ...store.get(),
  viewMode: filterName === 'daltonize' ? 'corr' : 'sim',
  lowVision: { enabled: filterName === 'simulate+blur', radius: 1.0 }
});

const backends = {
  gpu: {
    setup: (w, h) => engine.setSize(w, h),
    runFrame: filterName => engine.renderFrame(benchState(filterName)),
    finish: () => engine.finish()
  },
  cpu: {
    setup: (w, h) => cpuPath.setSize(w, h),
    runFrame: filterName => cpuPath.runFilter(filterName),
    finish: () => {}
  }
};

createBenchmarkPanel({
  container: ui.extraContainer,
  run: opts =>
    runBenchmark({
      backends,
      filters: BENCH_FILTERS,
      resolutions: [
        [1280, 720],
        [1920, 1080]
      ],
      frames: 300,
      warmup: 30,
      repeats: 3,
      ...opts
    })
});

// Alterna a visibilidade e a renderização entre GPU e CPU quando o estado mudar
store.subscribe((s, changed) => {
  if (changed.includes('backend')) {
    canvas.style.display = s.backend === 'gpu' ? 'block' : 'none';
    cpuCanvas.style.display = s.backend === 'cpu' ? 'block' : 'none';
  }

  if (s.backend === 'cpu') {
    cpuPath.setSize(s.resolution[0], s.resolution[1]);
    cpuPath.renderFrame(s);
  }
});

// Disponibiliza utilitário de recuperação de contraste no console para validação
window.computeContrastRecovery = () =>
  computeContrastRecovery({
    simulatePixel: cpuFilters.simulatePixel,
    daltonizePixel: cpuFilters.daltonizePixel
  });

// Inicia o loop principal em tempo real
engine.start(store);