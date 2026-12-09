#version 300 es
precision highp float;

uniform sampler2D u_tex;
uniform int u_deficiency;
uniform float u_severity;

in vec2 v_uv;
out vec4 outColor;

void main() {
  vec4 src = texture(u_tex, v_uv);
  vec3 inverted = 1.0 - src.rgb;

  // Pequena variação por tipo de deficiência para testar o uniform u_deficiency
  if (u_deficiency == 0) inverted.r *= 0.85;
  else if (u_deficiency == 1) inverted.g *= 0.85;
  else if (u_deficiency == 2) inverted.b *= 0.85;

  vec3 result = mix(src.rgb, inverted, clamp(u_severity, 0.0, 1.0));
  outColor = vec4(result, 1.0);
}