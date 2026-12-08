const SAMPLE_NAMES = [
  ['original', 'Original'],
  ['simulated', 'Simulada'],
  ['corrected', 'Corrigida'],
];

function formatRgb(rgb) {
  return `RGB ${rgb.map((value) => Math.round(value)).join(', ')}`;
}

export function createPixelInspector({ canvas, services }) {
  const card = document.createElement('aside');
  card.className = 'ui-pixel-inspector';
  card.hidden = true;
  card.setAttribute('aria-live', 'polite');

  const title = document.createElement('strong');
  title.textContent = 'Amostra de pixel';
  card.append(title);

  const values = new Map();
  for (const [key, label] of SAMPLE_NAMES) {
    const row = document.createElement('div');
    row.className = 'ui-pixel-row';
    const name = document.createElement('span');
    name.textContent = label;
    const value = document.createElement('span');
    row.append(name, value);
    card.append(row);
    values.set(key, value);
  }

  let lastSampleAt = -Infinity;
  let pendingEvent = null;
  let throttleTimer = null;

  const hide = () => {
    card.hidden = true;
    pendingEvent = null;
    if (throttleTimer !== null) {
      window.clearTimeout(throttleTimer);
      throttleTimer = null;
    }
  };

  const sample = () => {
    throttleTimer = null;
    if (!pendingEvent) return;
    const event = pendingEvent;
    pendingEvent = null;
    lastSampleAt = performance.now();

    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      card.hidden = true;
      return;
    }
    const u = (event.clientX - rect.left) / rect.width;
    const v = (event.clientY - rect.top) / rect.height;
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      hide();
      return;
    }

    const colors = services.sampleColors(u, v);
    if (!colors) {
      card.hidden = true;
      return;
    }
    for (const [key] of SAMPLE_NAMES) {
      values.get(key).textContent = formatRgb(colors[key]);
    }

    const cardWidth = card.offsetWidth || 220;
    const cardHeight = card.offsetHeight || 120;
    card.style.left = `${Math.max(8, Math.min(event.clientX + 14, window.innerWidth - cardWidth - 8))}px`;
    card.style.top = `${Math.max(8, Math.min(event.clientY + 14, window.innerHeight - cardHeight - 8))}px`;
    card.hidden = false;
  };

  const onPointerMove = (event) => {
    pendingEvent = event;
    const delay = Math.max(0, 30 - (performance.now() - lastSampleAt));
    if (throttleTimer === null) throttleTimer = window.setTimeout(sample, delay);
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', hide);

  return {
    element: card,
    destroy() {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', hide);
      hide();
      card.remove();
    },
  };
}
