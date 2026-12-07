#version 300 es
precision highp float;

uniform sampler2D u_tex;
in vec2 v_uv;
out vec4 outColor;

void main() {
  outColor = texture(u_tex, v_uv);
}