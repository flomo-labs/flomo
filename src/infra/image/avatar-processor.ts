import sharp from "sharp";
import type { AvatarProcessor } from "@/domain/profile/ports";

// Lado da foto guardada: 256 px cobre o maior avatar do app (128 px) em tela
// de 2x. WebP com qualidade 80 fica em ~10 a 20 KB.
export const AVATAR_SIZE = 256;

const ACCEPTED_FORMATS = new Set(["jpeg", "png", "webp"]);
// Recusa imagens gigantes (bomba de descompressão) antes de decodificar.
const MAX_INPUT_PIXELS = 25_000_000;

// Reprocessar (e não guardar o arquivo enviado) garante que o que vai ao
// Storage é uma imagem de verdade, sem EXIF/GPS e sem conteúdo embutido.
export function createAvatarProcessor(): AvatarProcessor {
  return {
    async process(bytes) {
      try {
        const input = sharp(bytes, {
          limitInputPixels: MAX_INPUT_PIXELS,
          failOn: "error",
          animated: false,
        });
        const { format } = await input.metadata();
        if (!format || !ACCEPTED_FORMATS.has(format)) return null;
        const out = await input
          .rotate()
          .resize(AVATAR_SIZE, AVATAR_SIZE, {
            fit: "cover",
            position: "centre",
          })
          .webp({ quality: 80 })
          .toBuffer();
        return new Uint8Array(out);
      } catch {
        return null;
      }
    },
  };
}
