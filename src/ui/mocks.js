const TEST_IMAGES = [
  'grafico_linhas_1280x720.png',
  'mapa_calor_jet_1280x720.png',
  'mapa_metro_1280x720.png',
  'grafico_barras_1280x720.png',
  'texto_baixo_contraste_1280x720.png',
  'rampa_rgb_1280x720.png',
];

const DEMO_WIDTH = 960;
const DEMO_HEIGHT = 540;
const COLOR_MATRICES = {
  protan: [
    [0.567, 0.433, 0],
    [0.558, 0.442, 0],
    [0, 0.242, 0.758],
  ],
  deutan: [
    [0.625, 0.375, 0],
    [0.7, 0.3, 0],
    [0, 0.3, 0.7],
  ],
  tritan: [
    [0.95, 0.05, 0],
    [0, 0.433, 0.567],
    [0, 0.475, 0.525],
  ],
};

let sampleImageData = null;
let sampleState = null;
let frameCanvases = null;

function getFrameCanvases() {
  if (frameCanvases) return frameCanvases;

  const createFrame = () => {
    const canvas = document.createElement('canvas');
    canvas.width = DEMO_WIDTH;
    canvas.height = DEMO_HEIGHT;
    return { canvas, context: canvas.getContext('2d', { willReadFrequently: true }) };
  };

  frameCanvases = {
    original: createFrame(),
    simulated: createFrame(),
    corrected: createFrame(),
  };
  return frameCanvases;
}

function clamp(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function simulateColor(red, green, blue, deficiency, severity) {
  const matrix = COLOR_MATRICES[deficiency] || COLOR_MATRICES.deutan;
  const original = [red, green, blue];
  return matrix.map((row, channel) => clamp(
    original[channel] * (1 - severity)
      + (row[0] * red + row[1] * green + row[2] * blue) * severity,
  ));
}

function correctColor(red, green, blue, simulated) {
  return [
    clamp(red + (red - simulated[0]) * 0.6),
    clamp(green + (green - simulated[1]) * 0.25),
    clamp(blue + (blue - simulated[2]) * 0.6),
  ];
}

function transformFrame(originalData, state) {
  const simulatedData = new ImageData(DEMO_WIDTH, DEMO_HEIGHT);
  const correctedData = new ImageData(DEMO_WIDTH, DEMO_HEIGHT);
  const severity = Math.min(1, Math.max(0, Number(state.severity) || 0));
  const matrix = COLOR_MATRICES[state.deficiency] || COLOR_MATRICES.deutan;
  const { data: original } = originalData;
  const { data: simulated } = simulatedData;
  const { data: corrected } = correctedData;

  for (let index = 0; index < original.length; index += 4) {
    const red = original[index];
    const green = original[index + 1];
    const blue = original[index + 2];
    const simulatedRed = clamp(
      red * (1 - severity) + (matrix[0][0] * red + matrix[0][1] * green + matrix[0][2] * blue) * severity,
    );
    const simulatedGreen = clamp(
      green * (1 - severity) + (matrix[1][0] * red + matrix[1][1] * green + matrix[1][2] * blue) * severity,
    );
    const simulatedBlue = clamp(
      blue * (1 - severity) + (matrix[2][0] * red + matrix[2][1] * green + matrix[2][2] * blue) * severity,
    );

    simulated[index] = simulatedRed;
    simulated[index + 1] = simulatedGreen;
    simulated[index + 2] = simulatedBlue;
    simulated[index + 3] = original[index + 3];
    corrected[index] = clamp(red + (red - simulatedRed) * 0.6);
    corrected[index + 1] = clamp(green + (green - simulatedGreen) * 0.25);
    corrected[index + 2] = clamp(blue + (blue - simulatedBlue) * 0.6);
    corrected[index + 3] = original[index + 3];
  }

  return { simulatedData, correctedData };
}

function paintCanvasPlaceholder(canvas, message) {
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#101b2d';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#e2e8f0';
  context.textAlign = 'center';
  context.font = '600 27px system-ui, sans-serif';
  context.fillText(message, canvas.width / 2, canvas.height / 2 - 12);
  context.fillStyle = '#aebbd0';
  context.font = '16px system-ui, sans-serif';
  context.fillText(
    'A captura real da webcam é conectada na aplicação integrada.',
    canvas.width / 2,
    canvas.height / 2 + 24,
  );
}

function drawComparison(canvas, state) {
  const context = canvas.getContext('2d');
  const { original, simulated, corrected } = getFrameCanvases();
  const frames = { original, simulated, corrected };
  const panels = state.viewMode === 'split3'
    ? [
      { frame: frames.original, start: 0, end: state.split.a },
      { frame: frames.simulated, start: state.split.a, end: state.split.b },
      { frame: frames.corrected, start: state.split.b, end: 1 },
    ]
    : [{
      frame: frames[state.viewMode === 'sim' ? 'simulated' : state.viewMode === 'corr' ? 'corrected' : 'original'],
      start: 0,
      end: 1,
    }];

  context.clearRect(0, 0, canvas.width, canvas.height);
  for (const panel of panels) {
    context.save();
    context.beginPath();
    context.rect(panel.start * canvas.width, 0, (panel.end - panel.start) * canvas.width, canvas.height);
    context.clip();
    context.filter = state.lowVision.enabled
      ? `blur(${Math.max(0, Number(state.lowVision.radius) || 0) * 2}px)`
      : 'none';
    context.drawImage(panel.frame.canvas, 0, 0, canvas.width, canvas.height);
    context.restore();
  }
}

export const demoServices = {
  listTestImages() {
    return [...TEST_IMAGES];
  },

  sampleColors(u, v) {
    if (!sampleImageData || !sampleState || u < 0 || u > 1 || v < 0 || v > 1) return null;
    const x = Math.min(DEMO_WIDTH - 1, Math.floor(u * DEMO_WIDTH));
    const y = Math.min(DEMO_HEIGHT - 1, Math.floor(v * DEMO_HEIGHT));
    const offset = (y * DEMO_WIDTH + x) * 4;
    const { data } = sampleImageData;
    const original = [data[offset], data[offset + 1], data[offset + 2]];
    const simulated = simulateColor(
      ...original,
      sampleState.deficiency,
      Math.min(1, Math.max(0, Number(sampleState.severity) || 0)),
    );
    return {
      original,
      simulated,
      corrected: correctColor(...original, simulated),
    };
  },
};

export function drawDemoScene(canvas, state, sourceImage) {
  if (state.source === 'webcam' || !sourceImage) {
    sampleImageData = null;
    sampleState = null;
    paintCanvasPlaceholder(canvas, state.source === 'webcam' ? 'Webcam selecionada' : 'Carregando imagem...');
    return;
  }

  const frames = getFrameCanvases();
  const originalContext = frames.original.context;
  const scale = Math.max(DEMO_WIDTH / sourceImage.width, DEMO_HEIGHT / sourceImage.height);
  const width = sourceImage.width * scale;
  const height = sourceImage.height * scale;

  originalContext.clearRect(0, 0, DEMO_WIDTH, DEMO_HEIGHT);
  originalContext.fillStyle = '#101b2d';
  originalContext.fillRect(0, 0, DEMO_WIDTH, DEMO_HEIGHT);
  originalContext.drawImage(
    sourceImage,
    (DEMO_WIDTH - width) / 2,
    (DEMO_HEIGHT - height) / 2,
    width,
    height,
  );

  const originalData = originalContext.getImageData(0, 0, DEMO_WIDTH, DEMO_HEIGHT);
  const { simulatedData, correctedData } = transformFrame(originalData, state);
  frames.simulated.context.putImageData(simulatedData, 0, 0);
  frames.corrected.context.putImageData(correctedData, 0, 0);
  sampleImageData = originalData;
  sampleState = state;
  drawComparison(canvas, state);
}
