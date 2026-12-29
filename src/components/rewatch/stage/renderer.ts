import {
  at4,
  rotation,
  turned,
  unit,
  WIDTH,
  type Camera,
  type Rotation,
  type Vec,
} from "./math";
import { RAMPS, type Ramp } from "./palette";
import { REEL_FRAGMENT, REEL_VERTEX } from "./shaders-reel";
import { MODE, WORLD_FRAGMENT, WORLD_VERTEX } from "./shaders-world";

// Tira de triângulos: dez números por vértice (posição, direção da frente e
// quatro atributos, que cada modo do shader lê do seu jeito).
export type Strip = number[];
export const VERTEX = 10;
// Tira que não muda, guardada na placa de vídeo.
export type Kept = { buffer: WebGLBuffer; count: number };
export type Sheets = {
  texture: WebGLTexture;
  update: (at: number, image: TexImageSource) => void;
};

export type Card = {
  at: Vec;
  turn?: Vec;
  width: number;
  layer: number;
  // Dobra a folha no meio.
  flex?: number;
};

const ATTRIBUTES = ["p", "n", "a"];
const NONE = [0, 0, 0, 0];

function buildProgram<Name extends string>(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
  names: readonly Name[],
) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (
      !gl.getShaderParameter(shader, gl.COMPILE_STATUS) &&
      !gl.isContextLost()
    ) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    }
    gl.attachShader(program, shader);
  }
  ATTRIBUTES.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  const at = Object.fromEntries(
    names.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<Name, WebGLUniformLocation | null>;
  return { program, at };
}

// Um canvas transparente que desenha o objeto do story por cima do texto. O
// texto nunca é animado: ele aparece quando o objeto sai da frente.
export class Renderer {
  private readonly reelProgram;
  private readonly world;
  private readonly live: WebGLBuffer;
  // Pontos do canvas por ponto do design, e densidade da tela (para o grão).
  private scale = 1;
  private readonly density: number;
  private half = 320;
  private x = 0;

  // `null` quando o navegador não tem WebGL2: o story fica só com o texto.
  static create(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    return gl ? new Renderer(canvas, gl) : null;
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly gl: WebGL2RenderingContext,
  ) {
    this.reelProgram = buildProgram(gl, REEL_VERTEX, REEL_FRAGMENT, [
      ...(["R", "T", "C", "B", "S", "L", "K", "D", "G"] as const),
    ]);
    this.world = buildProgram(gl, WORLD_VERTEX, WORLD_FRAGMENT, [
      ...(["M4", "X", "B", "S", "E", "K", "Q", "M", "G"] as const),
    ]);
    this.live = gl.createBuffer();
    ATTRIBUTES.forEach((_, i) => gl.enableVertexAttribArray(i));
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.density = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  }

  // Tamanho do palco em pontos do CSS.
  resize(width: number, height: number) {
    this.scale = (width / WIDTH) * this.density;
    this.half = (height / width) * (WIDTH / 2);
    this.canvas.width = Math.round(width * this.density);
    this.canvas.height = Math.round(height * this.density);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  destroy() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  // Abre a faixa da tela de um story, deslocado `x` pontos.
  page(x: number) {
    const { gl, scale, canvas } = this;
    const left = Math.max(0, Math.round(x * scale));
    const right = Math.min(canvas.width, Math.round((x + WIDTH) * scale));
    this.x = x;
    gl.scissor(left, 0, Math.max(0, right - left), canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  // O que vier depois fica por cima de tudo o que já foi desenhado.
  over() {
    this.gl.clear(this.gl.DEPTH_BUFFER_BIT);
  }

  // Imagens do mesmo tamanho, uma por camada. `update` troca uma delas.
  sheets(images: TexImageSource[], width: number, height: number): Sheets {
    const { gl } = this;
    const target = gl.TEXTURE_2D_ARRAY;
    const texture = gl.createTexture();
    const levels = Math.floor(Math.log2(Math.max(width, height))) + 1;
    gl.bindTexture(target, texture);
    gl.texStorage3D(target, levels, gl.RGBA8, width, height, images.length);
    const put = (at: number, image: TexImageSource) =>
      gl.texSubImage3D(
        target,
        0,
        0,
        0,
        at,
        width,
        height,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      );
    images.forEach((image, i) => put(i, image));
    gl.generateMipmap(target);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameterf(target, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return {
      texture,
      update(at, image) {
        gl.bindTexture(target, texture);
        put(at, image);
        gl.generateMipmap(target);
      },
    };
  }

  keep(strips: Strip[]): Kept[] {
    const { gl } = this;
    return strips.map((strip) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
      return { buffer, count: strip.length / VERTEX };
    });
  }

  private draw(strips: readonly (Strip | Kept)[]) {
    const { gl } = this;
    for (const strip of strips) {
      const kept = !Array.isArray(strip);
      gl.bindBuffer(gl.ARRAY_BUFFER, kept ? strip.buffer : this.live);
      if (!kept) {
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array(strip),
          gl.DYNAMIC_DRAW,
        );
      }
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX * 4, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, VERTEX * 4, 12);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, VERTEX * 4, 24);
      gl.drawArrays(
        gl.TRIANGLE_STRIP,
        0,
        kept ? strip.count : strip.length / VERTEX,
      );
    }
  }

  // `k` e `q` são os ajustes do modo, descritos no shader.
  mesh(
    mode: keyof typeof MODE,
    cam: Camera,
    strips: readonly (Strip | Kept)[],
    {
      ramp = RAMPS.steel,
      k = NONE,
      q = NONE,
      sheets,
    }: { ramp?: Ramp; k?: number[]; q?: number[]; sheets?: Sheets | null } = {},
  ) {
    const { gl } = this;
    const { program, at } = this.world;
    gl.useProgram(program);
    gl.uniformMatrix4fv(
      at.M4,
      false,
      [0, 1, 2, 3].flatMap((c) => cam.rows.map((row) => row[c])),
    );
    gl.uniform1f(at.X, this.x);
    gl.uniform1f(at.B, this.half);
    gl.uniform3fv(at.S, ramp.flat());
    gl.uniform3fv(at.E, cam.eye);
    gl.uniform4fv(at.K, k);
    gl.uniform4fv(at.Q, q);
    gl.uniform1i(at.M, MODE[mode]);
    gl.uniform1f(at.G, this.density);
    if (sheets) gl.bindTexture(gl.TEXTURE_2D_ARRAY, sheets.texture);
    this.draw(strips);
  }

  // Folhas soltas, da mais longe para a mais perto. Cada uma ganha a própria
  // fatia de profundidade, então nenhuma atravessa a outra.
  stack(mode: keyof typeof MODE, cam: Camera, strips: Strip[], sheets: Sheets) {
    const { gl } = this;
    strips.forEach((strip, i) => {
      gl.depthRange(1 - (i + 1) / strips.length, 1 - i / strips.length);
      this.mesh(mode, cam, [strip], { sheets });
    });
    gl.depthRange(0, 1);
  }

  // Pôsteres soltos no espaço.
  cards(cam: Camera, cards: Card[], sheets: Sheets) {
    const parts = 10;
    const strips = cards
      .map(({ at, turn = [0, 0, 0], width, layer, flex = 0 }) => {
        const r = rotation(turn[0], turn[1], turn[2]);
        const strip: Strip = [];
        for (let i = 0; i <= parts; i++) {
          const u = i / parts;
          const bend = flex * width * (0.25 - (u - 0.5) ** 2);
          const front = turned(r, unit([flex * 2 * (u - 0.5), 0, 1]));
          for (const v of [0, 1]) {
            const p = turned(r, [
              (u - 0.5) * width,
              (v - 0.5) * width * 1.5,
              bend,
            ]);
            strip.push(at[0] + p[0], at[1] + p[1], at[2] + p[2]);
            strip.push(front[0], front[1], front[2], u, v, layer, 0);
          }
        }
        return { depth: at4(cam.pw, at), strip };
      })
      .sort((a, b) => b.depth - a.depth)
      .map((card) => card.strip);
    this.stack("poster", cam, strips, sheets);
  }

  reel({
    turn: r,
    at,
    x,
    y,
    scale,
    zoom,
    light,
    glare,
    spin,
    film,
  }: {
    turn: Rotation;
    at: Vec;
    x: number;
    y: number;
    scale: number;
    zoom: number;
    light: Vec;
    // Direção do brilho em leque e giro do carretel, em radianos.
    glare: number;
    spin: number;
    // Raio do rolo de filme.
    film: number;
  }) {
    const { gl } = this;
    const { program, at: u } = this.reelProgram;
    gl.useProgram(program);
    gl.uniformMatrix3fv(
      u.R,
      false,
      [0, 1, 2].flatMap((c) => r.map((row) => row[c])),
    );
    gl.uniform3fv(u.T, at);
    gl.uniform4f(u.C, x, y, scale, this.x);
    gl.uniform2f(u.B, this.half, zoom);
    gl.uniform3fv(u.L, light);
    gl.uniform4f(u.K, glare, spin, 1, this.half * 2);
    gl.uniform3fv(u.S, RAMPS.steel.flat());
    gl.uniform1f(u.D, this.scale);
    gl.uniform1f(u.G, this.density);
    // Um triângulo só em volta do disco, que o shader recorta pelo raio. Com
    // dois, a emenda na diagonal às vezes aparece como um risco no aço.
    const disc = (z: number, radius: number, layer: number): Strip =>
      [
        [-Math.sqrt(3), -1],
        [Math.sqrt(3), -1],
        [0, 2],
      ].flatMap(([a, b]) => [
        ...[a * radius, b * radius, z],
        ...[0, 0, 1],
        ...[a * radius, b * radius, layer, film],
      ]);
    const side: Strip = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      side.push(c * film, s * film, 24, c, s, 0, c * 9, 0, 3, film);
      side.push(c * film, s * film, -24, c, s, 0, c * 9, 48, 3, film);
    }
    this.draw([disc(-27, 240, 1), side, disc(23, 240, 2), disc(27, 240, 0)]);
  }
}

// Várias tiras num desenho só.
export function joined(strips: readonly Strip[]): Strip {
  const out: Strip = [];
  strips.forEach((strip, i) => {
    if (i > 0) for (let k = 0; k < VERTEX; k++) out.push(strip[k]);
    for (const v of strip) out.push(v);
    for (let k = strip.length - VERTEX; k < strip.length; k++)
      out.push(strip[k]);
  });
  return out;
}

// Quadrado de pé: canto a canto, com (u, v) nos dois primeiros atributos.
export const quad = (
  place: (u: number, v: number) => Vec,
  front: Vec,
  layer = 0,
  extra = 0,
): Strip =>
  [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ].flatMap(([u, v]) => [...place(u, v), ...front, u, v, layer, extra]);
