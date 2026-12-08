// Gera os literais mat3 (column-major) para colar nos shaders GLSL,
// a partir das matrizes escritas em notação matemática normal (row-major).
// Isso evita o erro mais comum do bloco: esquecer que GLSL é column-major.

function transposeFlatten(rows) {
  // rows: array de 3 arrays (linhas). Retorna o array na ordem que o GLSL espera
  // para mat3(a,b,c, d,e,f, g,h,i) representar a MESMA matriz matemática.
  const m = rows;
  const colMajor = [];
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 3; row++) {
      colMajor.push(m[row][col]);
    }
  }
  return colMajor;
}

function fmt(arr) {
  return arr.map(x => {
    // mantém sinal e usa notação decimal, sem exponencial
    let s = x.toString();
    if (!s.includes('.') && !s.includes('e')) s += '.0';
    return s;
  }).join(', ');
}

const RGB_LMS = [
  [17.8824, 43.5161, 4.11935],
  [3.45565, 27.1554, 3.86714],
  [0.0299566, 0.184309, 1.46709],
];

const LMS_RGB = [
  [0.0809444, -0.130504, 0.116721],
  [-0.0102485, 0.0540193, -0.113615],
  [-0.000365297, -0.00412161, 0.693511],
];

const PROTAN = [
  [0, 2.02344, -2.52581],
  [0, 1, 0],
  [0, 0, 1],
];

const DEUTAN = [
  [1, 0, 0],
  [0.494207, 0, 1.24827],
  [0, 0, 1],
];

const TRITAN = [
  [1, 0, 0],
  [0, 1, 0],
  [-0.395913, 0.801109, 0],
];

const ADJ_PROTAN_DEUTAN = [
  [0, 0, 0],
  [0.7, 1, 0],
  [0.7, 0, 1],
];

const ADJ_TRITAN = [
  [1, 0, 0.7],
  [0, 1, 0.7],
  [0, 0, 0],
];

const named = {
  RGB_LMS, LMS_RGB, PROTAN, DEUTAN, TRITAN, ADJ_PROTAN_DEUTAN, ADJ_TRITAN,
};

for (const [name, m] of Object.entries(named)) {
  console.log(`// ${name} (column-major para GLSL)`);
  console.log(`mat3(${fmt(transposeFlatten(m))})`);
  console.log('');
}

// também exporta em JSON pra usar no JS (row-major, mais natural de ler/multiplicar)
console.log('--- JSON row-major (para colorMatrices.js) ---');
console.log(JSON.stringify(named, null, 2));
