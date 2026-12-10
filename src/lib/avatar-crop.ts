// Conta do recorte da foto de perfil, sem DOM: a imagem cobre um quadrado de
// visualização (`view` px), pode ser ampliada (`zoom` de 1 a MAX_ZOOM) e
// arrastada, sempre sem deixar borda vazia. Coordenadas em px da tela.

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

export type CropState = {
  // Ampliação sobre o ajuste "cobrir" (1 = o lado menor preenche o quadrado).
  zoom: number;
  // Canto superior esquerdo da imagem em relação ao quadrado (zero ou negativo).
  x: number;
  y: number;
};

type Size = { width: number; height: number };

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

// Escala da imagem na tela: o lado menor cobre o quadrado, vezes o zoom.
export function displayScale(image: Size, view: number, zoom: number) {
  return (view / Math.min(image.width, image.height)) * zoom;
}

// Mantém a imagem cobrindo o quadrado inteiro.
export function clampCrop(
  image: Size,
  view: number,
  state: CropState,
): CropState {
  const zoom = clamp(state.zoom, MIN_ZOOM, MAX_ZOOM);
  const scale = displayScale(image, view, zoom);
  return {
    zoom,
    x: clamp(state.x, view - image.width * scale, 0),
    y: clamp(state.y, view - image.height * scale, 0),
  };
}

// Recorte inicial: imagem centralizada, sem ampliação.
export function initialCrop(image: Size, view: number): CropState {
  const scale = displayScale(image, view, 1);
  return {
    zoom: 1,
    x: (view - image.width * scale) / 2,
    y: (view - image.height * scale) / 2,
  };
}

// Muda o zoom mantendo no lugar o ponto que está no centro do quadrado.
export function zoomCrop(
  image: Size,
  view: number,
  state: CropState,
  nextZoom: number,
): CropState {
  const before = displayScale(image, view, state.zoom);
  const centerX = (view / 2 - state.x) / before;
  const centerY = (view / 2 - state.y) / before;
  const zoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
  const after = displayScale(image, view, zoom);
  return clampCrop(image, view, {
    zoom,
    x: view / 2 - centerX * after,
    y: view / 2 - centerY * after,
  });
}

// Trecho da imagem original (em px dela) que fica dentro do quadrado.
export function sourceRect(image: Size, view: number, state: CropState) {
  const clamped = clampCrop(image, view, state);
  const scale = displayScale(image, view, clamped.zoom);
  return {
    sx: -clamped.x / scale,
    sy: -clamped.y / scale,
    size: view / scale,
  };
}
