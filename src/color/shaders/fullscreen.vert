#version 300 es

// Bloco 2 — Núcleo Matemático e Shaders
// Vertex shader do quad de tela cheia. Recebe a posição em clip space
// (-1..1) e devolve uv normalizado (0..1) para os fragment shaders.

layout(location = 0) in vec2 a_position;

out vec2 v_uv;

void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
