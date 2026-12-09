#version 300 es
precision highp float;

// Bloco 2 — mostra a textura sem alteração (usado para depuração/baseline).

in vec2 v_uv;
uniform sampler2D u_tex;
out vec4 outColor;

void main() {
  outColor = texture(u_tex, v_uv);
}
