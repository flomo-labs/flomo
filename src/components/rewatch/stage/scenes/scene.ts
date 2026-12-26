import { mix, seg, type Vec } from "../math";
import type { Renderer, Sheets } from "../renderer";

// O que toda cena recebe. Cada cena é uma função só do tempo: dá para pausar,
// voltar e pular sem estado perdido.
export type Kit = {
  stage: Renderer;
  // Metade da altura do palco em pontos do design (320 em 9:16, mais em
  // celular alto) e pontos do CSS por ponto do design. Mudam com a janela.
  view: { half: number; unit: number };
  // Pôsteres do ano, um por camada, e quantos são.
  pool: { sheets: Sheets; size: number };
  // Partes do texto que a cena mostra quando o objeto sai da frente
  // (`data-part`) e a página que segue a câmera (`data-floor`).
  parts: HTMLElement[];
  floor: HTMLElement;
  root: HTMLElement;
  // Cabeçalho em branco enquanto o fundo da cena está escuro.
  tint: (white: boolean) => void;
};

export type Scene = {
  // Duração em segundos. Depois dela o texto fica parado e só a luz e o objeto
  // seguem, devagar, com `drift`.
  seconds: number;
  draw: (t: number, drift: number) => void;
};

export function show(el: HTMLElement | undefined, visible: boolean) {
  if (el) el.style.visibility = visible ? "inherit" : "hidden";
}

// Zoom que cobre a tela alta até `from` e volta ao tamanho do design em `to`.
export const cover = (kit: Kit, t: number, from: number, to: number) =>
  mix(Math.max(1, kit.view.half / 320), 1, seg(t, from, to));

// Põe um plano da página na mesma câmera da cena. Cada linha diz quanto x, y e
// a origem do plano somam em x, y e na distância.
export function project(el: HTMLElement, x: Vec, y: Vec, w: Vec, unit: number) {
  const n = (v: number) => v.toFixed(7);
  el.style.transform = `matrix3d(${[
    ...[n(x[0]), n(y[0]), 0, n(w[0] / unit)],
    ...[n(x[1]), n(y[1]), 0, n(w[1] / unit)],
    ...[0, 0, 1, 0],
    ...[n(x[2] * unit), n(y[2] * unit), 0, n(w[2])],
  ].join()})`;
}
