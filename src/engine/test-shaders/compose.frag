#version 300 es
precision highp float;

uniform sampler2D u_texOriginal;
uniform sampler2D u_texSim;
uniform sampler2D u_texCorr;
uniform vec2 u_split;
uniform int u_viewMode;
uniform float u_dividerWidth;

in vec2 v_uv;
out vec4 outColor;

void main() {
  // Modos de visualização única: 1 = original, 2 = sim, 3 = corr
  if (u_viewMode == 1) {
    outColor = texture(u_texOriginal, v_uv);
    return;
  }
  if (u_viewMode == 2) {
    outColor = texture(u_texSim, v_uv);
    return;
  }
  if (u_viewMode == 3) {
    outColor = texture(u_texCorr, v_uv);
    return;
  }

  // Modo split3 (0)
  vec3 color;
  if (v_uv.x < u_split.x) {
    color = texture(u_texOriginal, v_uv).rgb;
  } else if (v_uv.x < u_split.y) {
    color = texture(u_texSim, v_uv).rgb;
  } else {
    color = texture(u_texCorr, v_uv).rgb;
  }

  // Desenho dos divisores com contorno escuro e núcleo claro
  float distA = abs(v_uv.x - u_split.x);
  float distB = abs(v_uv.x - u_split.y);
  float dist = min(distA, distB);

  float halfW = max(u_dividerWidth, 0.001) * 0.5;
  float border = 1.0 - smoothstep(halfW, halfW * 1.8, dist);
  float core = 1.0 - smoothstep(halfW * 0.3, halfW * 0.9, dist);

  color = mix(color, vec3(0.05), border * 0.85);
  color = mix(color, vec3(0.98), core);

  outColor = vec4(color, 1.0);
}