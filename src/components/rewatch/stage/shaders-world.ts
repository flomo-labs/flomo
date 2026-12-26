import { COMMON } from "./shaders-common";

// Como cada malha é pintada. O número é o uniforme `M` do shader.
export const MODE = {
  poster: 0,
  bar: 1,
  flat: 2,
  tunnel: 3,
  solid: 4,
  relief: 5,
  rail: 6,
  card: 7,
  paper: 8,
  shard: 9,
  water: 10,
  fire: 11,
  pulse: 12,
} as const;

export const WORLD_VERTEX = `#version 300 es
in vec3 p;
in vec3 n;
in vec4 a;
uniform mat4 M4;
uniform float X, B;
out vec3 N, P;
out vec4 A;
out float W;
void main() {
  N = n;
  P = p;
  A = a;
  vec4 q = M4 * vec4(p, 1.);
  W = q.w;
  q.x += X / 180. * q.w;
  q.y *= 320. / B;
  gl_Position = q;
}
`;

export const WORLD_FRAGMENT = `${COMMON}
in vec3 N, P;
in vec4 A;
in float W;
uniform vec3 E;
uniform vec4 K, Q;
uniform int M;
uniform sampler2DArray Y;
out vec4 o;
void main() {
  vec3 c;
  float al = 1.;
  if (M == 0) {  // pôster: N = frente, A = (u, v, camada)
    vec3 n = normalize(N);
    float face = dot(n, normalize(E - P));
    vec2 uv = A.xy;
    if (face < 0.)
      uv.x = 1. - uv.x;
    vec2 q = (uv - .5) * vec2(96., 144.);
    float d = box(q, vec2(48., 72.), 6.), px = fwidth(d) + 1e-4;
    al = 1. - smoothstep(-px, 0., d);
    c = texture(Y, vec3(uv, A.z)).rgb * mix(.74, 1., smoothstep(0., .7, abs(face))) *
        (face < 0. ? .84 : 1.);
  } else if (M == 1) {  // barra: A = (largura -1..1, horas, face, meia largura), K =
                        // (horas da ponta, raio, pontos por hora, corrida), Q = (chão
                        // percorrido, velocidade, calor da ponta, raia)
    float back = (K.x - A.y) * K.z,
          chart = .06 + A.y / 64. * .94;  // no gráfico, a cor diz quantas horas
    float race =
        Q.z -
        .78 * (1. -
               exp(-back /
                   95.));  // na corrida, a ponta é o ponto mais quente e o rastro esfria
    float col = floor((A.x * .5 + .5) * 6.),
          id = fract(sin(col * 12.9 + Q.w * 7.7) * 437.5),
          run = fract((back - Q.x * (1.15 + .5 * id)) / 260. +
                      id * 7.);  // riscos de luz que correm para trás
    float line = fract((A.x * .5 + .5) * 6.),
          thin = smoothstep(.12, .5, line) * smoothstep(.88, .5, line);
    race += Q.y * .2 * thin * step(.35, id) * smoothstep(0., .1, run) *
            smoothstep(.55, .1, run) * smoothstep(0., 30., back);
    float v = mix(chart, race, K.w);
    if (A.z > .5)
      v = v * .55 - .02;
    c = noise(ramp(v), .16);
    if (A.z < .5 && K.y > 1.) {
      vec2 q = vec2(A.x * A.w, (A.y - K.x) * K.z);
      float d = box(q - vec2(0., -400.), vec2(A.w, 400.), K.y), px = fwidth(d) + 1e-4;
      al = 1. - smoothstep(-px, 0., d);
    }
  } else if (M == 2) {  // pista
    c = vec3(K.xyz);
    al = K.w;
  } else if (M == 4) {  // sólido com luz: A = (u, v, face com número, camada), K = (base,
                        // luz, subida, contraluz), Q = direção da luz
    vec3 n = normalize(N), e = normalize(E - P);
    if (dot(n, e) < 0.)
      n = -n;
    vec3 l = normalize(Q.xyz);
    float v = K.x + K.y * pow(max(dot(n, l) * .5 + .5, 0.), 1.6) + K.z * A.y +
              K.w * pow(1. - max(dot(n, e), 0.), 3.);
    c = noise(ramp(v), .14);
    if (A.z > .5)
      c = mix(c, vec3(1., .96, .9),
              texture(Y, vec3(A.xy * vec2(1., -1.) + vec2(0., 1.), A.w)).r);
  } else if (M == 5) {  // relevo: A.y = altura 0..1, K = (câmera de cima 0..1, 0, 0, 0)
    float px = fwidth(A.y) + 1e-5, t = A.y * 16., f = fract(t), w = min(fwidth(t), .5),
          step1 = (floor(t) + smoothstep(0., w, f) - .5 + (f - .5) * .7) / 16.;
    vec3 n = normalize(N);
    float l = dot(n, normalize(vec3(-.7, -.5, .45)));
    c = noise(ramp(step1 * .98 + .04 + (l - .5) * .3 * (1. - K.x)), .1);
  } else if (M == 6) {  // trilho de luz: A = (distância, de lado a lado, sorteio, vai
                        // para o outro lado), K = (tempo, brilho, repouso, 0)
    float dir = A.w > .5 ? 1. : -1., nose = 1. - sqrt(max(0., 1. - A.y * A.y)),
          q = fract((dir * A.x + nose * 15.) / 620. - K.x * (.42 + .2 * A.z) + A.z * 5.3),
          comet = pow(q, A.w > .5 ? 2.2 : 3.) * smoothstep(1., .985, q);
    float px = fwidth(A.y) + 1e-4, tube = sqrt(max(0., 1. - A.y * A.y));
    al = 1. - smoothstep(1. - px, 1., abs(A.y));
    float v = mix(.1 + .9 * comet * K.y, K.z, 1. - K.y);
    c = noise(ramp(v * mix(.55, 1., tube) + .06 * tube), .13);
  } else if (M == 7) {  // cartão: A = (u, v, verso, 0), K = (inclinação x, inclinação y,
                        // força, 0). Frente: só o brilho da película, por cima do cartão.
    vec2 q = (A.xy - .5) * vec2(300., 424.);
    float d = box(q, vec2(150., 212.), 26.), px = fwidth(d) + 1e-4,
          edge = 1. - smoothstep(-px, 0., d);
    float an = A.x * .9 + A.y * .7 + K.x * 1.6 + K.y * 1.1,
          wave = sin(an * 7. + 1.3 * sin(A.y * 5. + K.y * 3.) +
                     .8 * sin(A.x * 6. - A.y * 3.));
    if (A.z > .5) {
      float t = (wave * .5 + .5) * 9. + .5, f = fract(t), w = min(fwidth(t), .5);
      c = noise(
          ramp(.12 + .62 * (floor(t) + smoothstep(0., w, f) - .5 + (f - .5) * .7) / 10.),
          .1);
      al = edge;
      vec2 b = vec2(-q.x, q.y) / 176. + .5;
      if (K.w > .5 && all(greaterThan(b, vec2(0.))) && all(lessThan(b, vec2(1.)))) {
        vec4 s = texture(Y, vec3(b, 0.));
        c = mix(c, s.rgb, s.a);
      }
    } else {  // película: faixas finas de cor que correm na diagonal, acesas só onde o
              // reflexo passa
      float s = (q.x * .82 + q.y * .57) / 300.,
            hue = s * 1.5 + .07 * sin(q.y / 46. + q.x / 90.) - K.x * .9 + K.y * .5,
            tone = .65 + .35 * cos(6.2832 * hue);
      float g1 = s + K.x * 1.5 - K.y * .7, glare = exp(-g1 * g1 * 16.), g2 = g1 + .62,
            thin = exp(-g2 * g2 * 190.), g3 = g1 + .5, hair = exp(-g3 * g3 * 900.);
      vec2 cell = floor((q + 300.) / 1.3);
      float seed = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5),
            spark = smoothstep(.965, 1., seed) *
                    pow(.5 + .5 * sin(seed * 900. + K.x * 26. + K.y * 19.), 6.);
      float rim = smoothstep(-3.4, -1.6, d),
            light = .10 + .36 * glare + .2 * thin + .16 * hair + spark * .75 * glare;
      vec3 prism = vec3(.68, .52, .74) +
                   vec3(.32, .26, .26) * cos(6.2832 * (hue * 1.3 + vec3(.02, .44, .70)));
      c = mix(prism, ramp(tone), .3);
      c = mix(c, vec3(1.), .3 * thin + .4 * hair + .4 * spark);
      al = edge * clamp(max(light, rim * (.6 + .4 * glare)), 0., .9);
      c = noise(c, .08);
    }
  } else if (M == 8) {  // folha: textura com luz na dobra, K.x = sombra
    vec3 n = normalize(N);
    float face = dot(n, normalize(E - P));
    vec2 uv = A.xy, q = (uv - .5) * vec2(96., 144.);
    float d = box(q, vec2(48., 72.), 3.), px = fwidth(d) + 1e-4;
    al = 1. - smoothstep(-px, 0., d);
    c = texture(Y, vec3(uv, A.z)).rgb;
    if (face < 0.)
      c = mix(c, vec3(.97, .93, .89), .82);
    c *= mix(.42, 1.06, smoothstep(0., .95, abs(face)));
    c = noise(c, .07);
  } else if (M == 9) {  // caco: A = (u, v, 0 frente ou 1 lado, luz própria), Q = direção
                        // da luz
    vec3 n = normalize(N), e = normalize(E - P), l = normalize(Q.xyz);
    float d = max(dot(n, l), 0.), s = pow(max(dot(n, normalize(l + e)), 0.), 26.);
    if (A.z < .5)
      c = noise(texture(Y, vec3(A.xy, 0.)).rgb * mix(1., .52 + .56 * d, A.w) +
                    vec3(1., .86, .74) * s * .26 * A.w,
                .05);
    else
      c = noise(ramp(.1 + .8 * pow(dot(n, l) * .5 + .5, 1.7) + .25 * s), .14);
  } else if (M == 10) {  // pôster na água: A = (u, v, camada, 0), K = (tempo da 1a gota,
                         // da 2a, raio do buraco, 1 = mostra só dentro do raio)
    vec2 q = A.xy * vec2(452., 678.), at = K.w > .5 ? vec2(226., 339.) : vec2(226., 250.),
         dir = q - at;
    float r = length(dir) + .001, h = 0., g = 0.;
    dir /= r;
    for (int i = 0; i < 2; i++) {
      float a = i == 0 ? K.x : K.y;
      if (a <= 0.)
        continue;
      float front = 270. * a, near = r - front,
            env = exp(-pow(near / (46. + 60. * a), 2.)) * exp(-a * .5) +
                  .35 * exp(-r / 90.) * exp(-a * 1.1);
      h += env * sin(near / 11.);
      g += env * cos(near / 11.);
    }
    float edge = K.z +
                 (sin(atan(dir.y, dir.x) * 2. + 1.1) * .10 +
                  sin(atan(dir.y, dir.x) * 3. - .7) * .055) *
                     K.z +
                 9. * h,
          d = K.w > .5 ? edge - r : r - edge;
    if (K.z < .5)
      d = K.w > .5 ? -1. : 999.;
    vec2 uv = A.xy + dir * g * 11. / vec2(452., 678.);
    vec2 b = (A.xy - .5) * vec2(96., 144.);
    float bx = box(b, vec2(48., 72.), 5.), px = fwidth(bx) + 1e-4;
    c = texture(Y, vec3(clamp(uv, 0., 1.), A.z)).rgb;
    float lines = h * 3.2, f = fract(lines), w = min(fwidth(lines), .5),
          step1 = floor(lines) + smoothstep(0., w, f);
    c = mix(c, ramp(.42 + .13 * step1),
            clamp(abs(g) * .42 + abs(h) * .2, 0., .62));  // as ondas são curvas de nível
    float rim = K.z > .5 ? smoothstep(64., 0., d) : 0.;
    float bands = floor(rim * 4.999) / 4.;
    c = mix(c, ramp(.35 + .6 * bands),
            rim > 0. && K.z < 700. ? .78 * step(.02, bands) : 0.);
    c = noise(c, .06);
    al = smoothstep(-.8, .8, d) * (1. - smoothstep(-px, 0., bx));
  } else if (M == 11) {  // pôster em chamas: A = (u, v, camada, vida da fagulha), K =
                         // (quanto queimou, tremor, borda chamuscada, 0)
    if (A.z > 8.5) {
      float d = length(A.xy);
      al = smoothstep(1., .55, d) * smoothstep(0., .25, A.w);
      c = ramp(.55 + .45 * A.w);
    } else {
      vec2 q = A.xy * vec2(452., 678.), p = q / 74.;
      float n = 0., k = .5;
      for (int i = 0; i < 4; i++) {
        vec2 g = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        vec4 s = fract(sin(vec4(dot(g, vec2(127.1, 311.7)),
                                dot(g + vec2(1., 0.), vec2(127.1, 311.7)),
                                dot(g + vec2(0., 1.), vec2(127.1, 311.7)),
                                dot(g + 1., vec2(127.1, 311.7)))) *
                       43758.5);
        n += k * mix(mix(s.x, s.y, f.x), mix(s.z, s.w, f.x), f.y);
        p = p * 2.03 + 17.;
        k *= .5;
      }
      float base = (1. - A.y) * .92 + (n - .47) * .62 + .16 * abs(A.x - .42),
            edge = min(min(q.x, 452. - q.x), min(q.y, 678. - q.y)) / 452. +
                   (n - .5) * .20 - .012;  // o fogo sobe de baixo
      float d = base + .14 - K.x;
      if (K.z > .5)
        d = min(d, edge * 1.6);
      c = texture(Y, vec3(A.xy, A.z)).rgb;
      c *=
          mix(.16, 1.,
              smoothstep(.05, mix(.24, .12, K.z), d));  // papel escurece antes de queimar
      float hot = 1. - clamp(d / .085, 0., 1.),
            glow = K.z > .5 ? .55 + .25 * sin(K.y * .8 + n * 20.) : 1., v = hot * 6.,
            f = fract(v), w = min(fwidth(v), .5);
      hot = (floor(v) + smoothstep(0., w, f)) / 6.;
      c = mix(c, ramp(.12 + .88 * hot * glow), step(.01, hot));
      c = noise(c, .09);
      float px = fwidth(d) + 1e-5;
      al = smoothstep(0., px, d);
    }
  } else if (M == 12) {  // pôster com pulso: igual ao caco, e K = (tempo da 1a batida,
                         // da 2a, 0 = coração ou 1 = círculo, força): curvas de nível
                         // saem do centro (Q.xy está na luz, o centro é fixo)
    vec3 n = normalize(N), e = normalize(E - P), l = normalize(Q.xyz);
    float d = max(dot(n, l), 0.), s = pow(max(dot(n, normalize(l + e)), 0.), 26.);
    vec2 p = (A.xy * vec2(452., 678.) - vec2(226., 318.)) / 150.;
    p.x = abs(p.x);
    float r;
    if (K.z > .5)
      r = length(p) - .5;
    else {
      vec2 b = vec2(p.x, .62 - p.y) / 1.2;
      r = b.x + b.y > 1.
              ? length(b - vec2(.25, .75)) - .35355
              : sqrt(min(dot(b - vec2(0., 1.), b - vec2(0., 1.)),
                         dot(b - .5 * max(b.x + b.y, 0.), b - .5 * max(b.x + b.y, 0.)))) *
                    sign(b.x - b.y);
    }
    if (A.z < .5) {
      c = texture(Y, vec3(A.xy, 0.)).rgb * mix(1., .56 + .52 * d, A.w);
      float heat = 0.;
      for (int i = 0; i < 2; i++) {
        float a = i == 0 ? K.x : K.y;
        if (a <= 0.)
          continue;
        float front = 2.9 * (1. - exp(-a * 1.5)) - .45, back = front - r;
        heat = max(heat, smoothstep(0., .05, back) * exp(-max(back, 0.) * 1.5) *
                             exp(-a * 1.15) * 1.25);
      }
      heat *= K.w;
      float t = heat * 9., f = fract(t), w = min(fwidth(t), .5),
            v = (floor(t) + smoothstep(0., w, f) - .5 + (f - .5) * .6) / 9.;
      c = mix(c, ramp(.3 + .68 * v), smoothstep(.06, .4, heat) * .9);
      c += vec3(1., .86, .74) * s * .22 * A.w;
      c = noise(c, .07);
    } else {
      float v = .1 + .8 * pow(dot(n, l) * .5 + .5, 1.7) + .25 * s;
      if (A.x + A.y > 0.) {  // o verso é relevo, na forma do pulso
        float t = (r + 1.) * 6.5, f = fract(t), w = min(fwidth(t), .5);
        v = v * .55 + .5 - (floor(t) + smoothstep(0., w, f) + (f - .5) * .5) * .052;
      }
      c = noise(ramp(v), .12);
    }
  } else {  // túnel: A = (distância, ângulo, tipo, camada), K = (câmera, saída, deriva)
    float s = A.x, an = A.y, left = K.y - s;
    float h = sin(s / 210. + 1.7 * sin(an + s / 700.)) * .5 +
              sin(an * 2. - s / 330. + K.z) * .32 +
              sin(an * 3. + s / 140. - K.z * .7) * .18;
    float v = .3 + .26 * h + .7 * exp(-max(left, 0.) / 520.) -
              .3 * exp(-max(s - K.x, 0.) / 130.) * smoothstep(0., 700., left);
    float lip = 1. - .74 * smoothstep(0., 74., left + 9. * h);
    v = mix(
        v, lip,
        K.w * smoothstep(260., 90.,
                         left));  // a boca do túnel: relevo que esfria para longe da luz
    float t = v * 15., f = fract(t), w = min(fwidth(t), .5);
    v = (floor(t) + smoothstep(0., w, f) - .5 + (f - .5) * .6) / 15.;
    c = ramp(v);
    if (A.z > .5) {
      float m = texture(Y, vec3(N.xy, A.w)).r;
      al = m;
      c = vec3(1., .965, .93);
    }
    c = noise(c, A.z > .5 ? .0 : .085);
  }
  if (al < .01)
    discard;
  o = vec4(clamp(c, 0., 1.) * al, al);
}
`;
