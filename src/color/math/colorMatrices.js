// src/color/math/colorMatrices.js
// Bloco 2 — Núcleo Matemático e Shaders
//
// Todas as matrizes e constantes físicas usadas na simulação/daltonização,
// comentadas com a origem. Escritas em notação matemática normal
// (row-major: matrix[linha][coluna]) para ficarem fáceis de ler e de
// multiplicar em JS. As versões usadas dentro dos shaders GLSL (que são
// column-major) ficam só nos arquivos .frag, já transpostas — ver o
// comentário "ATENÇÃO column-major" em cada shader e em docs/math-notes.md.

// --- RGB linear <-> LMS (cones da retina: Longo, Médio, Curto) ---
// Fonte: conjunto de coeficientes amplamente usado em implementações de
// simulação de daltonismo (ex.: Colorblind Web Page / Vischeck, derivado de
// Brettel, Viénot & Mollon 1997 e Viénot, Brettel & Mollon 1999).
// Ver docs/math-notes.md para a discussão sobre validação desses valores.
export const RGB_TO_LMS = [
  [17.8824, 43.5161, 4.11935],
  [3.45565, 27.1554, 3.86714],
  [0.0299566, 0.184309, 1.46709],
];

export const LMS_TO_RGB = [
  [0.0809444, -0.130504, 0.116721],
  [-0.0102485, 0.0540193, -0.113615],
  [-0.000365297, -0.00412161, 0.693511],
];

// --- Matrizes de deficiência (aplicadas em espaço LMS) ---
// Zeram/atenuam a resposta do cone ausente (protanopia: cone L; deuteranopia:
// cone M; tritanopia: cone S), reconstruindo o canal perdido a partir dos
// outros dois (projeção sobre o plano de confusão de cada dicromacia).
export const DEFICIENCY_MATRICES = {
  protan: [
    [0, 2.02344, -2.52581],
    [0, 1, 0],
    [0, 0, 1],
  ],
  deutan: [
    [1, 0, 0],
    [0.494207, 0, 1.24827],
    [0, 0, 1],
  ],
  tritan: [
    [1, 0, 0],
    [0, 1, 0],
    [-0.395913, 0.801109, 0],
  ],
};

// --- Matrizes de ajuste da daltonização (aplicadas ao vetor de erro, em
// espaço RGB linear) ---
// Redistribuem o erro (cor original − cor simulada) para os canais ainda
// perceptíveis por aquele tipo de daltonismo.
export const ADJUSTMENT_MATRICES = {
  protan: [
    [0, 0, 0],
    [0.7, 1, 0],
    [0.7, 0, 1],
  ],
  deutan: [
    [0, 0, 0],
    [0.7, 1, 0],
    [0.7, 0, 1],
  ],
  tritan: [
    [1, 0, 0.7],
    [0, 1, 0.7],
    [0, 0, 0],
  ],
};

// --- Alternativa mais rigorosa (citada no guia): Machado, Oliveira &
// Fernandes (2009). Mantemos só a referência aqui; se o grupo decidir usar
// como segundo modelo de comparação no artigo, as matrizes completas (uma
// por grau de severidade, já que o modelo de Machado não faz mix linear)
// entram nesta mesma estrutura.
export const MACHADO_2009_REFERENCE =
  'Machado, G.M., Oliveira, M.M., Fernandes, L.A.F. (2009). ' +
  'A Physiologically-based Model for Simulation of Color Vision Deficiency. ' +
  'IEEE TVCG.';

/** Multiplica uma matriz 3x3 (row-major) por um vetor 3. */
export function mulMat3Vec3(m, v) {
  return [
    m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
    m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
    m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
  ];
}

/** Multiplica duas matrizes 3x3 (row-major): resultado = a * b. */
export function mulMat3Mat3(a, b) {
  const r = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      r[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j];
    }
  }
  return r;
}

/**
 * Converte uma matriz row-major 3x3 para o array column-major (9 números)
 * que o GLSL `mat3(...)` espera. Usada só para gerar/conferir os literais
 * que foram colados nos shaders — nunca é chamada em tempo de execução.
 */
export function toGlslColumnMajor(m) {
  const out = [];
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) {
      out.push(m[row][col]);
    }
  }
  return out;
}
