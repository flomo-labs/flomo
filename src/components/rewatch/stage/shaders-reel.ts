import { COMMON } from "./shaders-common";

// Carretel de aço, desenhado por conta própria: anéis torneados, furos e o
// brilho em leque do metal escovado.
export const REEL_VERTEX = `#version 300 es
in vec3 p;
in vec3 n;
in vec4 a;
uniform mat3 R;
uniform vec3 T;
uniform vec4 C;
uniform vec2 B;
out vec3 N, P;
out vec4 A;
void main() {
  vec3 v = R * (p - T) * C.z;
  N = R * n;
  P = v;
  A = a;
  float w = (900. - v.z) / 900.;
  vec2 q = v.xy + (C.xy - vec2(180., 320.)) * w;
  gl_Position =
      vec4((q.x * B.y + C.w * w) / 180., -q.y * B.y / B.x, (w * 4.05 - .4) / 3.95, w);
}
`;

export const REEL_FRAGMENT = `${COMMON}
in vec3 N, P;
in vec4 A;
uniform vec3 L;
uniform vec4 K;
out vec4 o;
void main() {
  vec3 n = normalize(N), c;
  float al = 1., v;
  vec2 p = A.xy;
  float r = length(p), px = fwidth(r) + .0001, an = atan(p.y, p.x), la = K.x;
  if (A.z > 2.5) {
    v = .1 + .5 * pow(max(dot(n, normalize(L - P)), 0.), 1.4);
    v *= .72 + .28 * step(.5, fract(A.y / 5.));
  } else if (A.z > 1.5) {  // rolo visto de frente: uma volta fina por camada
    al = 1. - smoothstep(-.7, .7, (r - A.w) / px);
    float t = fract(r / 4.2), fine = clamp(1.6 - px * .8, 0., 1.),
          g = pow(abs(cos(an - la - .35)), 5.);
    v = (.07 + .5 * g) *
        mix(.78, .55 + .45 * smoothstep(0., .5, t) * (1. - smoothstep(.72, 1., t)), fine);
    float sh = 1e3, a5 = 1.2566371, k = floor((an - K.y) / a5 + .5) * a5 + K.y;
    vec2 q = p - 14. * vec2(cos(la), sin(la));
    for (int i = -1; i < 2; i++) {
      float b = k + float(i) * a5;
      sh = min(sh, length(q - 134. * vec2(cos(b), sin(b))) - 54.);
    }
    if (K.z > .5)
      v *= mix(.18, 1., 1. - smoothstep(-16., 6., sh));
  } else {  // aba de aço com cinco furos
    float a5 = 1.2566371, k = floor((an - K.y) / a5 + .5) * a5 + K.y;
    vec2 hc = 134. * vec2(cos(k), sin(k));
    float d = length(p - hc) - 54.;
    float hole = min(d, r - 11.), key = box(vec2(abs(dot(p, vec2(cos(K.y), sin(K.y)))),
                                                 dot(p, vec2(-sin(K.y), cos(K.y)))) -
                                                vec2(12., 0.),
                                            vec2(6., 4.), 1.);
    hole = min(hole, key);
    al = smoothstep(-.7, .7, hole / px) * (1. - smoothstep(-.7, .7, (r - 235.) / px));
    // cada anel é um degrau torneado: a borda entre dois anéis pega um fio de luz
    float band = r > 214.   ? .5
                 : r > 196. ? -.25
                 : r > 72.  ? .1
                 : r > 60.  ? 1.15
                 : r > 34.  ? -.5
                            : .8;
    float f = cos(an - la - band);
    v = .1 + .8 * pow(abs(f), 3.2) * (f > 0. ? 1. : .55);
    float lip = min(min(abs(r - 214.), abs(r - 196.)),
                    min(min(abs(r - 72.), abs(r - 60.)), abs(r - 34.)));
    v += smoothstep(1.6, .2, lip) * .16 * (.4 + .6 * abs(cos(an - la)));
    float rim = smoothstep(4., 1., abs(d - 2.)),
          out1 = smoothstep(3.4, .6, abs(r - 232.5));
    v += rim * .55 * dot(normalize(p - hc + 1e-4), vec2(cos(la), sin(la))) * -1. +
         out1 * .5 * cos(an - la);
    if (A.z > .5)
      v *= .3;
  }
  v *= mix(
      .2, 1.,
      smoothstep(30., 120., K.w - gl_FragCoord.y / D));  // sombra embaixo do cabeçalho
  c = noise(ramp(v), .13);
  if (al < .01)
    discard;
  o = vec4(clamp(c, 0., 1.) * al, al);
}
`;
