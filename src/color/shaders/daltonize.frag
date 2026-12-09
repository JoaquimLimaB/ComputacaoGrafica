#version 300 es
precision highp float;

// Bloco 2 — Daltonização assistiva: calcula a simulação internamente,
// projeta o erro (original - simulada) nos canais ainda intactos e soma
// de volta à cor original. Mesma observação de column-major do simulate.frag.

in vec2 v_uv;
uniform sampler2D u_tex;
uniform int u_deficiency;  // 0 protan, 1 deutan, 2 tritan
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

// Matrizes de ajuste (aplicadas ao vetor de erro, em RGB linear).
const mat3 M_ADJ_PROTAN_DEUTAN = mat3(0.0, 0.7, 0.7, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0);
const mat3 M_ADJ_TRITAN = mat3(1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.7, 0.7, 0.0);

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
  vec3 simLin = simulateLinear(lin, u_deficiency, u_severity);
  vec3 error = lin - simLin;

  mat3 adj = (u_deficiency == 2) ? M_ADJ_TRITAN : M_ADJ_PROTAN_DEUTAN;
  vec3 corrLin = clamp(lin + adj * error, 0.0, 1.0);

  outColor = vec4(linearToSrgb3(corrLin), 1.0);
}
