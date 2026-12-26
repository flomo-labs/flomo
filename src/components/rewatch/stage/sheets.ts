import { tmdbImageUrl, type TmdbImageSize } from "@/infra/catalog/tmdb/images";
import { CREAM, INK, PINK, rampColor, RAMPS } from "./palette";
import type { Renderer, Sheets } from "./renderer";

// Imagens das cenas: pôsteres do TMDB, números dos dominós, anos do túnel e
// folhas do calendário. Tudo leva o mesmo grão leve do resto.

let speck: HTMLCanvasElement | null = null;

// Azulejo de grão, repetido sobre as imagens e o fundo dos stories.
export function grainTile() {
  if (speck) return speck;
  const size = 128;
  speck = document.createElement("canvas");
  speck.width = size;
  speck.height = size;
  const context = speck.getContext("2d")!;
  const data = context.createImageData(size, size);
  // Em tela de baixa densidade o ponto é maior, então o grão é mais leve.
  const strength = window.devicePixelRatio >= 1.5 ? 24 : 15;
  let seed = 7;
  for (let i = 0; i < data.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = seed / 2147483647;
    data.data.fill(v > 0.5 ? 255 : 0, i, i + 3);
    data.data[i + 3] = Math.abs(v - 0.5) * strength;
  }
  context.putImageData(data, 0, 0);
  return speck;
}

type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function sheet(w: number, h: number, paint: Paint, grain = true) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d")!;
  paint(g, w, h);
  if (grain) {
    g.setTransform(1.5, 0, 0, 1.5, 0, 0);
    g.fillStyle = g.createPattern(grainTile(), "repeat")!;
    g.fillRect(0, 0, w, h);
  }
  return canvas;
}

// Letra da marca (Archivo Expanded). O nome da família vem da variável do Next.
function brand(g: CanvasRenderingContext2D, size: number) {
  const family = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-archivo")
    .trim();
  g.font = `800 ${size}px ${family || "sans-serif"}`;
  if ("fontStretch" in g) g.fontStretch = "expanded";
}

function plain(g: CanvasRenderingContext2D, size: number) {
  g.font = `700 ${size}px ${getComputedStyle(document.body).fontFamily}`;
  if ("fontStretch" in g) g.fontStretch = "normal";
}

function cover(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  image: HTMLImageElement,
) {
  const k = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const [iw, ih] = [image.naturalWidth * k, image.naturalHeight * k];
  g.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
}

// Lugar de quem não tem pôster: cor chapada com o play da marca.
const blank =
  (at: number): Paint =>
  (g, w, h) => {
    g.fillStyle = rampColor(RAMPS.night, 0.2 + 0.11 * (at % 6));
    g.fillRect(0, 0, w, h);
    g.fillStyle = CREAM;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.moveTo(w * 0.38, h * 0.4);
    g.lineTo(w * 0.66, h * 0.5);
    g.lineTo(w * 0.38, h * 0.6);
    g.fill();
    g.globalAlpha = 1;
  };

export type PosterSheets = { sheets: Sheets; ready: Promise<unknown> };

// Os pôsteres entram neutros e trocam quando a imagem chega. `ready` resolve
// quando todas chegaram ou falharam.
export function posterSheets(
  stage: Renderer,
  paths: readonly (string | null)[],
  { width, size }: { width: number; size: TmdbImageSize },
): PosterSheets {
  const height = width * 1.5;
  const sheets = stage.sheets(
    paths.map((_, i) => sheet(width, height, blank(i))),
    width,
    height,
  );
  const ready = Promise.all(
    paths.map(async (path, i) => {
      const src = tmdbImageUrl(path, size);
      if (!src) return;
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = src;
      try {
        await image.decode();
      } catch {
        return;
      }
      sheets.update(
        i,
        sheet(width, height, (g, w, h) => cover(g, w, h, image)),
      );
    }),
  );
  return { sheets, ready };
}

const mask = (w: number, h: number, paint: Paint) =>
  sheet(
    w,
    h,
    (g) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#fff";
      g.textAlign = "center";
      paint(g, w, h);
    },
    false,
  );

export const yearSheets = (stage: Renderer, years: readonly number[]) =>
  stage.sheets(
    years.map((year) =>
      mask(512, 160, (g) => {
        brand(g, 176);
        const { width } = g.measureText(String(year));
        g.translate(256, 143);
        g.scale(500 / width, 1);
        g.fillText(String(year), 0, 0);
      }),
    ),
    512,
    160,
  );

export const numberSheets = (stage: Renderer, numbers: readonly number[]) =>
  stage.sheets(
    numbers.map((n) =>
      mask(246, 420, (g) => {
        brand(g, 120);
        g.fillText(String(n), 123, 150, 210);
      }),
    ),
    246,
    420,
  );

// Folha de cada mês, com os dias do primeiro e do último play marcados.
export function monthSheets(stage: Renderer, year: number, marked: string[]) {
  const label = new Intl.DateTimeFormat("pt-BR", { month: "short" });
  const [w, h] = [480, 720];
  const months = Array.from({ length: 12 }, (_, month) =>
    sheet(w, h, (g) => {
      g.fillStyle = CREAM;
      g.fillRect(0, 0, w, h);
      g.fillStyle = rampColor(RAMPS.hours, 0.16 + (0.76 * month) / 11);
      g.fillRect(0, 0, w, 262);
      g.textAlign = "center";
      g.fillStyle = month > 7 ? INK : "#fff";
      brand(g, 124);
      const name = label
        .format(new Date(year, month, 1))
        .replace(".", "")
        .toUpperCase();
      g.fillText(name, w / 2, 196, 400);
      plain(g, 30);
      const first = new Date(year, month, 1).getDay();
      const days = new Date(year, month + 1, 0).getDate();
      for (let day = 1; day <= days; day++) {
        const n = first + day - 1;
        const [x, y] = [60 + (n % 7) * 60, 330 + Math.floor(n / 7) * 68];
        const iso = [year, month + 1, day]
          .map((v) => String(v).padStart(2, "0"))
          .join("-");
        const on = marked.includes(iso);
        if (on) {
          g.fillStyle = PINK;
          g.beginPath();
          g.arc(x, y - 11, 29, 0, 7);
          g.fill();
        }
        g.fillStyle = on ? "#fff" : n % 7 ? INK : "#b0104f";
        g.fillText(String(day), x, y);
      }
    }),
  );
  return stage.sheets(months, w, h);
}

// Imagem da página (a insígnia do perfil) como textura quadrada.
export async function imageSheets(stage: Renderer, src: string) {
  const size = 768;
  const image = new Image();
  image.src = src;
  await image.decode();
  return stage.sheets(
    [
      sheet(
        size,
        size,
        (g) => g.drawImage(image, 8, 8, size - 16, size - 16),
        false,
      ),
    ],
    size,
    size,
  );
}
