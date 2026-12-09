#version 300 es
precision highp float;

// Bloco 2 — Simulação de Protanopia (0), Deuteranopia (1) e Tritanopia (2).
// Pipeline: sRGB -> linear -> LMS -> LMS com deficiência -> RGB linear ->
// mix pela severidade -> sRGB.
//
// ATENÇÃO column-major: em GLSL, mat3(a,b,c, d,e,f, g,h,i) preenche por
// COLUNAS (coluna0=(a,b,c), coluna1=(d,e,f), coluna2=(g,h,i)). As matrizes
// abaixo foram geradas a partir das matrizes "normais" (row-major) de
// src/color/math/colorMatrices.js com gen_matrices.js, exatamente para não
// cair nesse erro (o mais comum do bloco). Qualquer mudança matemática deve
// ser feita primeiro em colorMatrices.js e regerada de lá.

in vec2 v_uv;
uniform sampler2D u_tex;
uniform int u_deficiency;  // 0 protan, 1 deutan, 2 tritan (ver shared/constants.js: DEFICIENCY)
uniform float u_severity;  // 0..1
out vec4 outColor;

float srgbToLinear(float c) {
  return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4);
}
float linearToSrgb(float c) {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1.0 / 2.4) - 0.055;
}
vec3 srgbToLinear3(vec3 c) {
  return vec3(srgbToLinear(c.r), srgbToLinear(c.g), srgbToLinear(c.b));
}
vec3 linearToSrgb3(vec3 c) {
  return vec3(linearToSrgb(c.r), linearToSrgb(c.g), linearToSrgb(c.b));
}

const mat3 M_RGB_LMS = mat3(17.8824, 3.45565, 0.0299566, 43.5161, 27.1554, 0.184309, 4.11935, 3.86714, 1.46709);
const mat3 M_LMS_RGB = mat3(0.0809444, -0.0102485, -0.000365297, -0.130504, 0.0540193, -0.00412161, 0.116721, -0.113615, 0.693511);

const mat3 M_PROTAN = mat3(0.0, 0.0, 0.0, 2.02344, 1.0, 0.0, -2.52581, 0.0, 1.0);
const mat3 M_DEUTAN = mat3(1.0, 0.494207, 0.0, 0.0, 0.0, 0.0, 0.0, 1.24827, 1.0);
const mat3 M_TRITAN = mat3(1.0, 0.0, -0.395913, 0.0, 1.0, 0.801109, 0.0, 0.0, 0.0);

// Usada também pelo daltonize.frag (copiada ali — GLSL não tem #include).
vec3 simulateLinear(vec3 lin, int deficiency, float severity) {
  vec3 lms = M_RGB_LMS * lin;
  vec3 lmsSim;
  if (deficiency == 0) lmsSim = M_PROTAN * lms;
  else if (deficiency == 1) lmsSim = M_DEUTAN * lms;
  else lmsSim = M_TRITAN * lms;
  vec3 rgbSim = M_LMS_RGB * lmsSim;
  return mix(lin, rgbSim, severity);
}

void main() {
  vec3 srgb = texture(u_tex, v_uv).rgb;
  vec3 lin = srgbToLinear3(srgb);
  vec3 simLin = clamp(simulateLinear(lin, u_deficiency, u_severity), 0.0, 1.0);
  outColor = vec4(linearToSrgb3(simLin), 1.0);
}
