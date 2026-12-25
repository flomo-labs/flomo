import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import {
  isAllowedAvatarUrl,
  loadStoryAvatar,
  loadStoryPoster,
} from "./story-image-loader";

const SUPABASE = "https://abc.supabase.co";
const AVATAR = `${SUPABASE}/storage/v1/object/public/avatars/u/f.webp`;

async function webp() {
  return sharp({
    create: { width: 256, height: 256, channels: 3, background: "#e11d74" },
  })
    .webp()
    .toBuffer();
}

describe("isAllowedAvatarUrl", () => {
  it.each([AVATAR, "https://lh3.googleusercontent.com/a/foto=s96-c"])(
    "aceita %s",
    (url) => expect(isAllowedAvatarUrl(url, SUPABASE)).toBe(true),
  );

  it.each([
    "http://lh3.googleusercontent.com/a/foto",
    "https://lh3.googleusercontent.com.exemplo.com/a",
    `${SUPABASE}/rest/v1/profiles`,
    "https://169.254.169.254/latest/meta-data",
    "nada",
  ])("recusa %s", (url) =>
    expect(isAllowedAvatarUrl(url, SUPABASE)).toBe(false),
  );
});

describe("loadStoryAvatar", () => {
  it("converte o WebP em PNG no tamanho pedido, sem seguir redirecionamento", async () => {
    const fetchImpl = vi.fn(async () => new Response(await webp()));
    const out = await loadStoryAvatar(AVATAR, 80, SUPABASE, fetchImpl);
    const bytes = Buffer.from(out!.split(",")[1], "base64");
    const meta = await sharp(bytes).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["png", 80, 80]);
    expect(fetchImpl).toHaveBeenCalledWith(
      AVATAR,
      expect.objectContaining({ redirect: "error" }),
    );
  });

  it("não busca endereço fora das origens aceitas", async () => {
    const fetchImpl = vi.fn();
    expect(
      await loadStoryAvatar(
        "https://exemplo.com/a.png",
        80,
        SUPABASE,
        fetchImpl,
      ),
    ).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("cai nas iniciais se a foto não carregar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchImpl = vi.fn(async () => new Response("", { status: 404 }));
    expect(await loadStoryAvatar(AVATAR, 80, SUPABASE, fetchImpl)).toBeNull();
    vi.restoreAllMocks();
  });
});

describe("loadStoryPoster", () => {
  const size = { width: 560, height: 840 };

  it("sem pôster devolve nulo sem buscar", async () => {
    const fetchImpl = vi.fn();
    expect(await loadStoryPoster(null, "w780", size, fetchImpl)).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("falha quando o pôster não carrega", async () => {
    const fetchImpl = vi.fn(async () => new Response("", { status: 500 }));
    await expect(
      loadStoryPoster("/p.jpg", "w780", size, fetchImpl),
    ).rejects.toThrow();
  });
});
