import { describe, expect, it } from "vitest";
import {
  clampCrop,
  initialCrop,
  MAX_ZOOM,
  sourceRect,
  zoomCrop,
} from "./avatar-crop";

const VIEW = 200;
const WIDE = { width: 800, height: 400 };

describe("avatar-crop", () => {
  it("começa centralizado: o quadrado pega o meio da imagem larga", () => {
    const crop = initialCrop(WIDE, VIEW);
    expect(crop.zoom).toBe(1);
    // escala 0,5: a imagem mede 400x200 na tela e o quadrado mostra o meio.
    expect(crop.x).toBe(-100);
    expect(crop.y).toBe(0);
    expect(sourceRect(WIDE, VIEW, crop)).toMatchObject({ sx: 200, size: 400 });
  });

  it("não deixa arrastar para fora da imagem", () => {
    const base = initialCrop(WIDE, VIEW);
    expect(clampCrop(WIDE, VIEW, { ...base, x: 50, y: 30 })).toMatchObject({
      x: 0,
      y: 0,
    });
    expect(clampCrop(WIDE, VIEW, { ...base, x: -999, y: -999 })).toMatchObject({
      x: -200,
      y: 0,
    });
  });

  it("zoom mantém o centro e respeita os limites", () => {
    const base = initialCrop(WIDE, VIEW);
    const zoomed = zoomCrop(WIDE, VIEW, base, 2);
    expect(sourceRect(WIDE, VIEW, zoomed)).toEqual({
      sx: 300,
      sy: 100,
      size: 200,
    });
    expect(zoomCrop(WIDE, VIEW, base, 99).zoom).toBe(MAX_ZOOM);
    expect(zoomCrop(WIDE, VIEW, zoomed, 0.1).zoom).toBe(1);
  });

  it("o recorte nunca sai da imagem", () => {
    const tall = { width: 300, height: 900 };
    for (const zoom of [1, 1.7, 3]) {
      const crop = zoomCrop(tall, VIEW, initialCrop(tall, VIEW), zoom);
      const { sx, sy, size } = sourceRect(tall, VIEW, crop);
      expect(sx).toBeGreaterThanOrEqual(-1e-9);
      expect(sy).toBeGreaterThanOrEqual(-1e-9);
      expect(sx + size).toBeLessThanOrEqual(tall.width + 1e-9);
      expect(sy + size).toBeLessThanOrEqual(tall.height + 1e-9);
    }
  });
});
