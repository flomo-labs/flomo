// O que a extensão guarda no navegador: o token, os títulos já escolhidos e,
// até o navegador fechar, o que já foi marcado.
import type { CatalogRef } from "../../src/domain/catalog/types";
import { videoKey, type Video } from "./detector";

export async function getToken(): Promise<string | null> {
  const { token } = await chrome.storage.local.get("token");
  return typeof token === "string" ? token : null;
}

const refKey = (video: Video) =>
  `ref:${video.mediaType}:${video.title.toLowerCase()}`;

export async function getChoice(video: Video): Promise<CatalogRef | undefined> {
  const key = refKey(video);
  return (await chrome.storage.local.get(key))[key] as CatalogRef | undefined;
}

export const saveChoice = (video: Video, ref: CatalogRef) =>
  chrome.storage.local.set({ [refKey(video)]: ref });

export const forgetChoice = (video: Video) =>
  chrome.storage.local.remove(refKey(video));

const markedKey = (key: string) => `marked:${key}`;

export async function wasMarked(key: string): Promise<boolean> {
  const name = markedKey(key);
  return Boolean((await chrome.storage.session.get(name))[name]);
}

export const rememberMarked = (video: Video) =>
  chrome.storage.session.set({ [markedKey(videoKey(video))]: true });
