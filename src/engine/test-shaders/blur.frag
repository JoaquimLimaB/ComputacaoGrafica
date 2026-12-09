#version 300 es
precision highp float;

uniform sampler2D u_tex;
uniform vec2 u_texelSize;
uniform vec2 u_direction;
uniform float u_radius;

in vec2 v_uv;
out vec4 outColor;

void main() {
  vec2 stepUv = u_direction * u_texelSize * u_radius;
  vec3 sum = vec3(0.0);

  sum += texture(u_tex, v_uv - 2.0 * stepUv).rgb;
  sum += texture(u_tex, v_uv - 1.0 * stepUv).rgb;
  sum += texture(u_tex, v_uv).rgb;
  sum += texture(u_tex, v_uv + 1.0 * stepUv).rgb;
  sum += texture(u_tex, v_uv + 2.0 * stepUv).rgb;

  outColor = vec4(sum / 5.0, 1.0);
}