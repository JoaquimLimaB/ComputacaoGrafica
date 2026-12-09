#version 300 es
precision highp float;

// Bloco 2 — Desfoque gaussiano separável (pesos binomiais [1,4,6,4,1]/16).
// Chamado duas vezes pelo Bloco 1 (passe horizontal com u_direction=(1,0) e
// depois vertical com u_direction=(0,1)); as duas passadas juntas equivalem
// a um kernel 5x5 completo.

in vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_texelSize;  // 1.0 / resolution
uniform vec2 u_direction;  // (1,0) ou (0,1)
uniform float u_radius;    // escala do espaçamento entre taps
out vec4 outColor;

void main() {
  float weights[5];
  weights[0] = 1.0 / 16.0;
  weights[1] = 4.0 / 16.0;
  weights[2] = 6.0 / 16.0;
  weights[3] = 4.0 / 16.0;
  weights[4] = 1.0 / 16.0;

  vec3 sum = vec3(0.0);
  for (int i = -2; i <= 2; i++) {
    vec2 offset = u_texelSize * u_direction * (float(i) * u_radius);
    sum += texture(u_tex, v_uv + offset).rgb * weights[i + 2];
  }
  outColor = vec4(sum, 1.0);
}
