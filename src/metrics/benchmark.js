/**
 * Motor genérico de benchmark e painel interativo para o Bloco 4.
 * Mede em laço síncrono com performance.now() e chama finish() antes de
 * parar o cronómetro para capturar a conclusão efetiva da GPU.
 */

import { toCsv, download } from './csvExport.js';

function detectBrowserName() {
  const ua = navigator.userAgent || '';
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('Chrome/') && !ua.includes('Chromium/')) return 'Chrome';
  if (ua.includes('Firefox/')) return 'Firefox';
  return navigator.appName || 'Desconhecido';
}

function detectMachineName() {
  const platform = navigator.platform || navigator.userAgentData?.platform || 'Desconhecida';
  const cores = navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency}c` : 'n/a';
  return `${platform} (${cores})`;
}

/**
 * Tenta obter o nome da GPU via WEBGL_debug_renderer_info.
 * @returns {string}
 */
export function detectGpuName() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return 'CPU / Sem WebGL';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (renderer) return String(renderer);
    }
    return String(gl.getParameter(gl.RENDERER) || 'WebGL');
  } catch {
    return 'Indisponível';
  }
}

function computeStats(samplesMs) {
  const n = samplesMs.length;
  if (n === 0) {
    return { media_ms: 0, desvio_ms: 0, p95_ms: 0, fps: 0 };
  }

  let sum = 0;
  for (let i = 0; i < n; i++) sum += samplesMs[i];
  const mean = sum / n;

  let sqDiffSum = 0;
  for (let i = 0; i < n; i++) {
    const diff = samplesMs[i] - mean;
    sqDiffSum += diff * diff;
  }
  const stdDev = Math.sqrt(sqDiffSum / n);

  const sorted = samplesMs.slice().sort((a, b) => a - b);
  const p95Idx = Math.min(n - 1, Math.max(0, Math.ceil(0.95 * n) - 1));
  const p95 = sorted[p95Idx];

  const fps = mean > 0 ? 1000 / mean : 0;

  return {
    media_ms: Number(mean.toFixed(4)),
    desvio_ms: Number(stdDev.toFixed(4)),
    p95_ms: Number(p95.toFixed(4)),
    fps: Number(fps.toFixed(2)),
  };
}

/**
 * Executa o benchmark para combinações de backend, resolução e filtro.
 * @param {{
 *   backends: Record<string, { setup: Function, runFrame: Function, finish: Function }>,
 *   resolutions: Array<[number, number]>,
 *   frames?: number,
 *   warmup?: number,
 *   repeats?: number,
 *   filters: string[],
 *   onProgress?: (info: { done: number, total: number, backend: string, resolution: [number, number], filter: string, repeat: number }) => void
 * }} params
 * @returns {Promise<Array<object>>}
 */
export async function runBenchmark({
  backends,
  resolutions,
  frames = 300,
  warmup = 30,
  repeats = 3,
  filters,
  onProgress,
}) {
  const backendEntries = Object.entries(backends || {});
  const resList = Array.isArray(resolutions) ? resolutions : [];
  const filterList = Array.isArray(filters) ? filters : [];

  const totalSteps = backendEntries.length * resList.length * filterList.length * repeats;
  let doneSteps = 0;

  const machine = detectMachineName();
  const browser = detectBrowserName();
  const gpu = detectGpuName();
  const rows = [];

  for (const [backendName, backend] of backendEntries) {
    if (!backend) continue;

    for (const res of resList) {
      const [width, height] = res;
      if (typeof backend.setup === 'function') {
        backend.setup(width, height);
      }

      for (const filterName of filterList) {
        const allSamples = [];

        for (let r = 0; r < repeats; r++) {
          // Aquecimento (warmup) fora da medição
          for (let w = 0; w < warmup; w++) {
            backend.runFrame(filterName);
          }
          if (typeof backend.finish === 'function') {
            backend.finish();
          }

          // Medição síncrona quadro a quadro incluindo finish() antes de parar o cronómetro
          for (let f = 0; f < frames; f++) {
            const t0 = performance.now();
            backend.runFrame(filterName);
            if (typeof backend.finish === 'function') {
              backend.finish();
            }
            const t1 = performance.now();
            allSamples.push(t1 - t0);
          }

          doneSteps++;
          if (typeof onProgress === 'function') {
            onProgress({
              done: doneSteps,
              total: Math.max(1, totalSteps),
              backend: backendName,
              resolution: [width, height],
              filter: filterName,
              repeat: r + 1,
            });
          }

          // Pequena pausa para manter a UI responsiva entre repetições
          await new Promise((resolve) => setTimeout(resolve, 0));
        }

        const stats = computeStats(allSamples);
        rows.push({
          maquina: machine,
          navegador: browser,
          gpu,
          backend: backendName,
          filtro: filterName,
          largura: width,
          altura: height,
          quadros: frames * repeats,
          ...stats,
        });
      }
    }
  }

  return rows;
}

/**
 * Cria o painel de benchmark dentro do container fornecido (ex.: ui.extraContainer).
 * @param {{ container: HTMLElement, run: (opts?: object) => Promise<Array<object>> }} params
 */
export function createBenchmarkPanel({ container, run }) {
  if (!container) {
    throw new Error('createBenchmarkPanel exige um elemento `container`.');
  }

  let lastRows = [];

  container.innerHTML = `
    <div class="bench-panel" style="font-family: inherit; margin-top: 12px;">
      <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 8px;">
        <button type="button" data-bench-run>Rodar benchmark</button>
        <button type="button" data-bench-csv disabled>Baixar CSV</button>
        <span data-bench-status style="font-size: 0.9em;">Pronto</span>
      </div>
      <progress data-bench-progress value="0" max="100" style="width: 100%; height: 14px; margin-bottom: 10px;"></progress>
      <div style="overflow-x: auto;">
        <table data-bench-table border="1" cellpadding="6" cellspacing="0" style="width: 100%; border-collapse: collapse; font-size: 0.85em;">
          <thead>
            <tr>
              <th>Backend</th>
              <th>Filtro</th>
              <th>Resolução</th>
              <th>Quadros</th>
              <th>Média (ms)</th>
              <th>Desvio (ms)</th>
              <th>p95 (ms)</th>
              <th>FPS</th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
    </div>
  `;

  const btnRun = container.querySelector('[data-bench-run]');
  const btnCsv = container.querySelector('[data-bench-csv]');
  const statusEl = container.querySelector('[data-bench-status]');
  const progressEl = container.querySelector('[data-bench-progress]');
  const tbody = container.querySelector('[data-bench-table] tbody');

  function renderTable(rows) {
    tbody.innerHTML = '';
    for (const row of rows) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${row.backend}</td>
        <td>${row.filtro}</td>
        <td>${row.largura}x${row.altura}</td>
        <td>${row.quadros}</td>
        <td>${row.media_ms}</td>
        <td>${row.desvio_ms}</td>
        <td>${row.p95_ms}</td>
        <td>${row.fps}</td>
      `;
      tbody.appendChild(tr);
    }
  }

  btnRun.addEventListener('click', async () => {
    btnRun.disabled = true;
    btnCsv.disabled = true;
    progressEl.value = 0;
    statusEl.textContent = 'Executando benchmark...';

    try {
      const rows = await run({
        onProgress: ({ done, total, backend, filter, resolution }) => {
          progressEl.value = Math.round((done / total) * 100);
          statusEl.textContent = `${backend} | ${filter} (${resolution[0]}x${resolution[1]}) — ${done}/${total}`;
        },
      });
      lastRows = Array.isArray(rows) ? rows : [];
      renderTable(lastRows);
      progressEl.value = 100;
      btnCsv.disabled = lastRows.length === 0;
      statusEl.textContent = `Concluído (${lastRows.length} linhas).`;
    } catch (err) {
      statusEl.textContent = `Erro: ${err?.message || err}`;
    } finally {
      btnRun.disabled = false;
    }
  });

  btnCsv.addEventListener('click', () => {
    if (lastRows.length === 0) return;
    const csv = toCsv(lastRows);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    download(csv, `benchmark_${stamp}.csv`);
  });

  return {
    getRows: () => lastRows.slice(),
  };
}