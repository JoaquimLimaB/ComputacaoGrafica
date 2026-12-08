#version 300 es
precision highp float;

// Bloco 2 — Compõe os três painéis (original | simulada | corrigida) com
// dois divisores arrastáveis, ou mostra um único painel conforme u_viewMode.
// Os rótulos de texto são responsabilidade da UI (Bloco 3) — aqui só a
// imagem e a linha do divisor.

in vec2 v_uv;
uniform sampler2D u_texOriginal;
uniform sampler2D u_texSim;
uniform sampler2D u_texCorr;
uniform vec2 u_split;        // posição dos 2 divisores em x, 0..1 (a < b)
uniform int u_viewMode;      // 0 split3, 1 original, 2 sim, 3 corr
uniform float u_dividerWidth; // largura da linha do divisor, em uv
out vec4 outColor;

vec3 drawDivider(vec3 base, float x, float pos, float halfWidth) {
  float d = abs(x - pos);
  // contorno escuro mais largo, depois a linha branca por cima: fica
  // visível tanto sobre fundo claro quanto escuro.
  float edge = smoothstep(halfWidth * 1.6, halfWidth * 1.1, d);
  float line = smoothstep(halfWidth, halfWidth * 0.4, d);
  vec3 withEdge = mix(base, vec3(0.0), edge * 0.6);
  return mix(withEdge, vec3(1.0), line);
}

void main() {
  vec3 original = texture(u_texOriginal, v_uv).rgb;
  vec3 sim = texture(u_texSim, v_uv).rgb;
  vec3 corr = texture(u_texCorr, v_uv).rgb;

  vec3 color;
  if (u_viewMode == 1) {
    color = original;
  } else if (u_viewMode == 2) {
    color = sim;
  } else if (u_viewMode == 3) {
    color = corr;
  } else {
    // split3: original | simulada | corrigida, da esquerda para a direita
    if (v_uv.x < u_split.x) color = original;
    else if (v_uv.x < u_split.y) color = sim;
    else color = corr;

    float halfWidth = max(u_dividerWidth, 0.0008) * 0.5;
    color = drawDivider(color, v_uv.x, u_split.x, halfWidth);
    color = drawDivider(color, v_uv.x, u_split.y, halfWidth);
  }

  outColor = vec4(color, 1.0);
}
