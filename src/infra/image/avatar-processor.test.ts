import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { AVATAR_SIZE, createAvatarProcessor } from "./avatar-processor";

const processor = createAvatarProcessor();

async function image(format: "jpeg" | "png" | "gif", w = 600, h = 300) {
  return sharp({
    create: { width: w, height: h, channels: 3, background: "#e11d74" },
  })
    [format]()
    .toBuffer();
}

describe("createAvatarProcessor", () => {
  it.each(["jpeg", "png"] as const)(
    "%s vira WebP quadrado de 256 px",
    async (f) => {
      const out = await processor.process(await image(f));
      expect(out).not.toBeNull();
      const meta = await sharp(out!).metadata();
      expect(meta.format).toBe("webp");
      expect([meta.width, meta.height]).toEqual([AVATAR_SIZE, AVATAR_SIZE]);
    },
  );

  it("tira os metadados (EXIF)", async () => {
    const withExif = await sharp(await image("jpeg"))
      .withExif({ IFD0: { Copyright: "segredo" } })
      .toBuffer();
    const out = await processor.process(withExif);
    expect((await sharp(out!).metadata()).exif).toBeUndefined();
  });

  it("recusa formato fora da lista, lixo e vazio", async () => {
    expect(await processor.process(await image("gif"))).toBeNull();
    expect(
      await processor.process(new TextEncoder().encode("<svg/>")),
    ).toBeNull();
    expect(await processor.process(new Uint8Array(0))).toBeNull();
  });

  it("recusa imagem com pixels demais", async () => {
    const big = await sharp({
      create: { width: 6000, height: 6000, channels: 3, background: "#000" },
    })
      .png({ compressionLevel: 9 })
      .toBuffer();
    expect(await processor.process(big)).toBeNull();
  });
});
