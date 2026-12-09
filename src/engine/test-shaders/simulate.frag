#version 300 es
precision highp float;

uniform sampler2D u_tex;
uniform int u_deficiency;
uniform float u_severity;

in vec2 v_uv;
out vec4 outColor;

void main() {
  vec4 src = texture(u_tex, v_uv);
  vec3 swapped = src.bgr; // padrão: troca R e B

  if (u_deficiency == 1) {
    swapped = src.brg; // deutan mock
  } else if (u_deficiency == 2) {
    swapped = src.gbr; // tritan mock
  }

  vec3 result = mix(src.rgb, swapped, clamp(u_severity, 0.0, 1.0));
  outColor = vec4(result, 1.0);
}