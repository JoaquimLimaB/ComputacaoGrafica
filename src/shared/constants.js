export const DEFICIENCY  = { protan: 0, deutan: 1, tritan: 2 };       // int p/ os shaders
export const VIEW_MODE   = { split3: 0, original: 1, sim: 2, corr: 3 }; // int p/ compose.frag
export const RESOLUTIONS = { hd: [1280, 720], fullhd: [1920, 1080] };

export const SHADER_FILES = {                      // nomes dos arquivos do Bloco 2
  vert: 'fullscreen.vert', passthrough: 'passthrough.frag', simulate: 'simulate.frag',
  daltonize: 'daltonize.frag', blur: 'blur.frag', compose: 'compose.frag'
};

export const BENCH_FILTERS = ['simulate', 'daltonize', 'simulate+blur'];

export const DEFAULT_STATE = {
  source:     'image',                 // 'webcam' | 'image'
  imageName:  null,                    // nome de uma imagem de teste (ou null)
  imageFile:  null,                    // File enviado pelo usuário (ou null)
  deficiency: 'deutan',                // 'protan' | 'deutan' | 'tritan'
  severity:   1.0,                     // 0.0 a 1.0
  lowVision:  { enabled: false, radius: 1.0 },
  split:      { a: 0.33, b: 0.66 },    // posição (0..1 em x) dos dois divisores
  viewMode:   'split3',                // 'split3' | 'original' | 'sim' | 'corr'
  resolution: [1280, 720],
  backend:    'gpu',                   // 'gpu' | 'cpu'
  running:    true
};