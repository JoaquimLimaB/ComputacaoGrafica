const DEFICIENCIES = [
  ['protan', 'Protanopia'],
  ['deutan', 'Deuteranopia'],
  ['tritan', 'Tritanopia'],
];

const VIEW_MODES = [
  ['split3', 'Comparação: Original | Simulada | Corrigida'],
  ['original', 'Original'],
  ['sim', 'Simulada'],
  ['corr', 'Corrigida'],
];

const IMAGE_LABELS = {
  grafico_linhas: 'Gráfico de linhas',
  mapa_calor_jet: 'Mapa de calor (Jet)',
  mapa_metro: 'Mapa de metrô',
  grafico_barras: 'Gráfico de barras',
  texto_baixo_contraste: 'Texto com baixo contraste',
  rampa_rgb: 'Rampa RGB e escala de cinza',
};

function createField(labelText, control) {
  const label = document.createElement('label');
  label.className = 'ui-field';

  const title = document.createElement('span');
  title.textContent = labelText;
  label.append(title, control);
  return label;
}

function createSelect(options) {
  const select = document.createElement('select');
  for (const [value, text] of options) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    select.append(option);
  }
  return select;
}

function createGroup(titleText, descriptionText) {
  const group = document.createElement('section');
  group.className = 'ui-control-group';

  const heading = document.createElement('h3');
  heading.textContent = titleText;
  group.append(heading);

  if (descriptionText) {
    const description = document.createElement('p');
    description.className = 'ui-group-description';
    description.textContent = descriptionText;
    group.append(description);
  }

  return group;
}

function formatImageName(name) {
  const match = name.match(/^(.*)_(\d{3,4}x\d{3,4})\.png$/i);
  const scene = match ? match[1] : name.replace(/\.[^.]+$/, '');
  const resolution = match ? match[2].replace('x', ' × ') : '';
  const label = IMAGE_LABELS[scene] || scene.replace(/_/g, ' ');
  return resolution ? `${label} · ${resolution}` : label;
}

export function createControls({ store, services, onMessage }) {
  const panel = document.createElement('section');
  panel.className = 'ui-controls';
  panel.setAttribute('aria-labelledby', 'ui-controls-title');

  const heading = document.createElement('h2');
  heading.id = 'ui-controls-title';
  heading.textContent = 'Ajustar visualização';
  panel.append(heading);

  const inputGroup = createGroup('Entrada', 'Escolha a cena que será analisada.');
  const source = createSelect([
    ['image', 'Imagem de teste ou arquivo'],
    ['webcam', 'Webcam em tempo real'],
  ]);
  source.id = 'ui-source';
  inputGroup.append(createField('Fonte da cena', source));

  const images = createSelect([]);
  images.id = 'ui-image';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Escolha uma cena de teste';
  images.append(placeholder);

  const imageNames = services.listTestImages();
  for (const name of imageNames) {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = formatImageName(name);
    images.append(option);
  }
  inputGroup.append(createField('Cena de teste', images));

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.id = 'ui-image-file';
  inputGroup.append(createField('Abrir uma imagem', fileInput));
  const selectedFile = document.createElement('p');
  selectedFile.className = 'ui-selected-file ui-help';
  selectedFile.hidden = true;
  inputGroup.append(selectedFile);
  panel.append(inputGroup);

  const visionGroup = createGroup('Perfil visual', 'Ajuste a condição e a intensidade da visualização.');
  const deficiency = createSelect(DEFICIENCIES);
  deficiency.id = 'ui-deficiency';
  visionGroup.append(createField('Tipo de daltonismo', deficiency));

  const severity = document.createElement('input');
  severity.type = 'range';
  severity.min = '0';
  severity.max = '100';
  severity.step = '1';
  severity.id = 'ui-severity';
  const severityValue = document.createElement('output');
  severityValue.htmlFor = severity.id;
  severityValue.className = 'ui-range-value';
  const severityField = createField('Severidade', severity);
  severityField.append(severityValue);
  visionGroup.append(severityField);

  const lowVision = document.createElement('input');
  lowVision.type = 'checkbox';
  lowVision.id = 'ui-low-vision';
  const lowVisionLabel = createField('Ativar baixa visão', lowVision);
  lowVisionLabel.classList.add('ui-checkbox-field');
  visionGroup.append(lowVisionLabel);

  const radius = document.createElement('input');
  radius.type = 'range';
  radius.min = '0';
  radius.max = '4';
  radius.step = '0.1';
  radius.id = 'ui-radius';
  const radiusValue = document.createElement('output');
  radiusValue.htmlFor = radius.id;
  radiusValue.className = 'ui-range-value';
  const radiusField = createField('Intensidade do desfoque', radius);
  radiusField.append(radiusValue);
  visionGroup.append(radiusField);
  panel.append(visionGroup);

  const displayGroup = createGroup('Comparação e desempenho', 'Compare os resultados e escolha a qualidade de processamento.');
  const viewMode = createSelect(VIEW_MODES);
  viewMode.id = 'ui-view-mode';
  displayGroup.append(createField('Modo de visualização', viewMode));

  const resolution = createSelect([
    ['1280x720', 'HD — 1280 × 720'],
    ['1920x1080', 'Full HD — 1920 × 1080'],
  ]);
  resolution.id = 'ui-resolution';
  displayGroup.append(createField('Resolução de saída', resolution));

  const backend = createSelect([
    ['gpu', 'GPU (WebGL2)'],
    ['cpu', 'CPU'],
  ]);
  backend.id = 'ui-backend';
  displayGroup.append(createField('Caminho de processamento', backend));

  const cpuNotice = document.createElement('p');
  cpuNotice.className = 'ui-help';
  cpuNotice.textContent = 'No caminho CPU, a comparação tripla muda para Corrigida; os divisores ficam indisponíveis.';
  displayGroup.append(cpuNotice);

  const running = document.createElement('button');
  running.type = 'button';
  running.className = 'ui-button ui-pause-button';
  displayGroup.append(running);
  panel.append(displayGroup);

  const uploadFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onMessage('Selecione um arquivo de imagem válido.');
      return;
    }
    onMessage('');
    store.set({ source: 'image', imageName: null, imageFile: file });
  };

  source.addEventListener('change', () => {
    store.set({ source: source.value });
  });
  images.addEventListener('change', () => {
    if (!images.value) return;
    store.set({ source: 'image', imageName: images.value, imageFile: null });
  });
  fileInput.addEventListener('change', () => {
    uploadFile(fileInput.files[0]);
    fileInput.value = '';
  });
  deficiency.addEventListener('change', () => store.set({ deficiency: deficiency.value }));
  severity.addEventListener('input', () => store.set({ severity: Number(severity.value) / 100 }));
  lowVision.addEventListener('change', () => {
    store.set({
      lowVision: {
        ...store.get().lowVision,
        enabled: lowVision.checked,
      },
    });
  });
  radius.addEventListener('input', () => {
    store.set({
      lowVision: {
        ...store.get().lowVision,
        radius: Number(radius.value),
      },
    });
  });
  viewMode.addEventListener('change', () => store.set({ viewMode: viewMode.value }));
  resolution.addEventListener('change', () => {
    store.set({ resolution: resolution.value.split('x').map(Number) });
  });
  backend.addEventListener('change', () => {
    const patch = { backend: backend.value };
    if (backend.value === 'cpu' && store.get().viewMode === 'split3') {
      patch.viewMode = 'corr';
    }
    store.set(patch);
  });
  running.addEventListener('click', () => store.set({ running: !store.get().running }));

  const sync = (state) => {
    source.value = state.source;
    images.value = state.imageName || '';
    selectedFile.textContent = state.imageFile
      ? `Arquivo selecionado: ${state.imageFile.name}`
      : '';
    selectedFile.hidden = !state.imageFile;
    deficiency.value = state.deficiency;
    const severityPercent = Math.round(Math.min(1, Math.max(0, state.severity)) * 100);
    severity.value = String(severityPercent);
    severityValue.value = `${severityPercent}%`;
    lowVision.checked = state.lowVision.enabled;
    radius.value = String(state.lowVision.radius);
    radiusValue.value = Number(state.lowVision.radius).toFixed(1);
    viewMode.value = state.viewMode;
    viewMode.options[0].disabled = state.backend === 'cpu';
    resolution.value = state.resolution.join('x');
    backend.value = state.backend;
    running.textContent = state.running ? 'Pausar (P)' : 'Retomar (P)';
    running.setAttribute('aria-pressed', String(!state.running));
    cpuNotice.hidden = state.backend !== 'cpu';
    radius.disabled = !state.lowVision.enabled;
    images.disabled = state.source !== 'image';
    fileInput.disabled = state.source !== 'image';
  };

  const unsubscribe = store.subscribe(sync);
  sync(store.get());

  return {
    element: panel,
    imageNames,
    uploadFile,
    destroy() {
      unsubscribe();
    },
  };
}
