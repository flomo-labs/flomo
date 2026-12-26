// Base dos dois programas: mapa de calor de sete cores e grão leve em todo
// degradê, para ele não sair liso nem em faixas.
export const COMMON = `#version 300 es
precision highp float;
precision highp sampler2DArray;
float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}
uniform vec3 S[7];
uniform float D, G;
vec3 ramp(float v) {
  v = clamp(v, 0., 1.) * 6.;
  vec3 o = S[0];
  for (int i = 1; i < 7; i++)
    o = mix(o, S[i], clamp(v - float(i - 1), 0., 1.));
  return o;
}
// grão parado, do tamanho de um ponto da tela, mais leve em tela de baixa densidade, onde
// o ponto é maior: aparece mais nos tons médios, como em impressão
vec3 noise(vec3 c, float k) {
  vec2 g = floor(gl_FragCoord.xy / max(1., G * .5));
  float n = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453) - .5,
        l = dot(c, vec3(.3, .6, .1));
  return c + n * k * mix(.5, .8, clamp(G - 1., 0., 1.)) * (.6 + 2.2 * l * (1. - l));
}
`;
