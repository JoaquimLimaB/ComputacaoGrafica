const MIN_POSITION = 0.05;
const MAX_POSITION = 0.95;
const MIN_GAP = 0.05;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createSplitDivider({ canvas, store }) {
  const overlay = document.createElement('div');
  overlay.className = 'ui-split-overlay';
  overlay.setAttribute('aria-label', 'Divisores dos painéis de comparação');

  const labels = ['Original', 'Simulada', 'Corrigida'].map((text) => {
    const label = document.createElement('span');
    label.className = 'ui-panel-label';
    label.textContent = text;
    overlay.append(label);
    return label;
  });

  const dividers = ['a', 'b'].map((key, index) => {
    const divider = document.createElement('button');
    divider.type = 'button';
    divider.className = 'ui-split-divider';
    divider.dataset.splitKey = key;
    divider.setAttribute('role', 'slider');
    divider.setAttribute('aria-label', `Divisor ${index + 1}`);
    divider.setAttribute('aria-orientation', 'vertical');
    divider.setAttribute('aria-valuemin', '5');
    divider.setAttribute('aria-valuemax', '95');
    overlay.append(divider);
    return divider;
  });

  const container = canvas.parentElement;
  if (!container) throw new Error('O canvas precisa estar dentro de um elemento para exibir os divisores.');
  const previousPosition = container.style.position;
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  container.append(overlay);

  const updateOverlayBounds = () => {
    const canvasRect = canvas.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    overlay.style.left = `${canvasRect.left - containerRect.left + container.scrollLeft}px`;
    overlay.style.top = `${canvasRect.top - containerRect.top + container.scrollTop}px`;
    overlay.style.width = `${canvasRect.width}px`;
    overlay.style.height = `${canvasRect.height}px`;
  };

  const sync = (state) => {
    const { a, b } = state.split;
    dividers[0].style.left = `${a * 100}%`;
    dividers[1].style.left = `${b * 100}%`;
    dividers[0].setAttribute('aria-valuenow', String(Math.round(a * 100)));
    dividers[1].setAttribute('aria-valuenow', String(Math.round(b * 100)));
    dividers[0].setAttribute('aria-valuemin', '5');
    dividers[0].setAttribute('aria-valuemax', String(Math.round((b - MIN_GAP) * 100)));
    dividers[1].setAttribute('aria-valuemin', String(Math.round((a + MIN_GAP) * 100)));
    dividers[1].setAttribute('aria-valuemax', '95');
    labels[0].style.left = `${(a / 2) * 100}%`;
    labels[1].style.left = `${((a + b) / 2) * 100}%`;
    labels[2].style.left = `${((b + 1) / 2) * 100}%`;
    overlay.hidden = state.viewMode !== 'split3' || state.backend === 'cpu';
  };

  const updatePosition = (key, clientX) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const position = clamp((clientX - rect.left) / rect.width, MIN_POSITION, MAX_POSITION);
    const { a, b } = store.get().split;

    if (key === 'a') {
      store.set({ split: { a: Math.min(position, b - MIN_GAP), b } });
    } else {
      store.set({ split: { a, b: Math.max(position, a + MIN_GAP) } });
    }
  };

  dividers.forEach((divider) => {
    divider.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      divider.setPointerCapture(event.pointerId);
      const current = store.get().split[divider.dataset.splitKey];
      const rect = canvas.getBoundingClientRect();
      divider.dataset.dragOffset = String(event.clientX - (rect.left + current * rect.width));
    });
    divider.addEventListener('pointermove', (event) => {
      if (divider.hasPointerCapture(event.pointerId)) {
        const dragOffset = Number(divider.dataset.dragOffset) || 0;
        updatePosition(divider.dataset.splitKey, event.clientX - dragOffset);
      }
    });
    divider.addEventListener('pointerup', (event) => {
      if (divider.hasPointerCapture(event.pointerId)) divider.releasePointerCapture(event.pointerId);
    });
    divider.addEventListener('pointercancel', (event) => {
      if (divider.hasPointerCapture(event.pointerId)) divider.releasePointerCapture(event.pointerId);
    });
    divider.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const key = divider.dataset.splitKey;
      const { a, b } = store.get().split;
      const step = event.shiftKey ? 0.05 : 0.01;
      const current = key === 'a' ? a : b;
      const next = event.key === 'Home'
        ? MIN_POSITION
        : event.key === 'End'
          ? MAX_POSITION
          : current + (event.key === 'ArrowRight' ? step : -step);
      const rect = canvas.getBoundingClientRect();
      updatePosition(key, rect.left + clamp(next, MIN_POSITION, MAX_POSITION) * rect.width);
    });
  });

  const unsubscribe = store.subscribe(sync);
  const resizeObserver = new ResizeObserver(updateOverlayBounds);
  resizeObserver.observe(canvas);
  window.addEventListener('resize', updateOverlayBounds);
  updateOverlayBounds();
  sync(store.get());

  return {
    element: overlay,
    destroy() {
      unsubscribe();
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateOverlayBounds);
      overlay.remove();
      if (previousPosition !== container.style.position && container.style.position === 'relative') {
        container.style.position = previousPosition;
      }
    },
  };
}
