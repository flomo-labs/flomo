import sharp from "sharp";
import { tmdbImageUrl, type TmdbImageSize } from "../catalog/tmdb/images";

// Baixa o pôster e a foto para dentro da imagem do story (#956) e entrega cada
// um já recortado no tamanho final, como data URL: o gerador não lê WebP e não
// faz requisição própria. Só busca nas origens conhecidas (sem redirecionar),
// para um endereço gravado no perfil nunca virar requisição para outro lugar.
const TIMEOUT_MS = 8_000;
const MAX_BYTES = 10_000_000;
const MAX_INPUT_PIXELS = 25_000_000;
const GOOGLE_PHOTO_HOST = /^lh[0-9]*\.googleusercontent\.com$/;

type Size = { width: number; height: number };
type Fetch = typeof fetch;

export function isAllowedAvatarUrl(
  value: string,
  supabaseUrl: string | undefined,
): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.username || url.password) return false;
  if (url.protocol === "https:" && GOOGLE_PHOTO_HOST.test(url.hostname)) {
    return !url.port;
  }
  if (!supabaseUrl) return false;
  return (
    url.origin === new URL(supabaseUrl).origin &&
    url.pathname.startsWith("/storage/v1/object/public/avatars/")
  );
}

async function download(
  url: string,
  size: Size,
  format: "jpeg" | "png",
  fetchImpl: Fetch,
): Promise<string> {
  const response = await fetchImpl(url, {
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Imagem respondeu ${response.status}.`);
  if (Number(response.headers.get("content-length")) > MAX_BYTES) {
    throw new Error("Imagem grande demais.");
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error("Imagem grande demais.");
  const resized = sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS }).resize(
    size.width,
    size.height,
    { fit: "cover" },
  );
  const out = await (
    format === "jpeg" ? resized.jpeg({ quality: 90 }) : resized.png()
  ).toBuffer();
  return `data:image/${format};base64,${out.toString("base64")}`;
}

// Nulo quando o título não tem pôster. Falha de rede sobe como erro: a imagem
// sem o pôster não serve para compartilhar.
export async function loadStoryPoster(
  path: string | null,
  tmdbSize: TmdbImageSize,
  size: Size,
  fetchImpl: Fetch = fetch,
): Promise<string | null> {
  const url = tmdbImageUrl(path, tmdbSize);
  return url ? download(url, size, "jpeg", fetchImpl) : null;
}

// Nulo sem foto ou se ela não carregar: a imagem sai com as iniciais.
export async function loadStoryAvatar(
  value: string | null,
  side: number,
  supabaseUrl: string | undefined,
  fetchImpl: Fetch = fetch,
): Promise<string | null> {
  if (!value || !isAllowedAvatarUrl(value, supabaseUrl)) return null;
  try {
    return await download(
      value,
      { width: side, height: side },
      "png",
      fetchImpl,
    );
  } catch (error) {
    console.error("Falha ao carregar a foto do story:", error);
    return null;
  }
}
