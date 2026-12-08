function formatResolution(resolution) {
  return `${resolution[0]} × ${resolution[1]}`;
}

export function createHud({ store }) {
  const hud = document.createElement('section');
  hud.className = 'ui-hud';
  hud.setAttribute('aria-label', 'Informações de desempenho');

  const performance = document.createElement('span');
  const backend = document.createElement('span');
  const resolution = document.createElement('span');
  hud.append(performance, backend, resolution);

  const sync = (state) => {
    backend.textContent = `Processamento: ${state.backend.toUpperCase()}`;
    resolution.textContent = `Resolução: ${formatResolution(state.resolution)}`;
  };
  const unsubscribe = store.subscribe(sync);
  sync(store.get());

  return {
    element: hud,
    report({ fps, frameTimeMs }) {
      performance.textContent = `${fps.toFixed(1)} FPS · ${frameTimeMs.toFixed(2)} ms/quadro`;
    },
    destroy() {
      unsubscribe();
    },
  };
}
