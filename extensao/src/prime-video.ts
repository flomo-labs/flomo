// Script de conteúdo do Prime Video. Só lê o que a página já mostra: não
// clica, não injeta código nela, não chama o serviço e não envia nada.
import {
  EMPTY_STATE,
  FINISHED,
  MIN_DURATION,
  observe,
  progress,
  videoKey,
} from "./detector";
import type { BackgroundRequest, ContentRequest } from "./messages";

const TITLE = ".atvwebplayersdk-title-text";
const EPISODE_INFO = ".atvwebplayersdk-episode-info";

// querySelectorAll que entra também nos componentes com shadow DOM.
function all(selector: string, root: ParentNode = document): Element[] {
  const found = [...root.querySelectorAll(selector)];
  if (found.length) return found;
  for (const el of root.querySelectorAll("*")) {
    // A API só aceita elementos HTML: com um SVG ela lança erro.
    if (!(el instanceof HTMLElement)) continue;
    const shadow = chrome.dom?.openOrClosedShadowRoot(el) ?? el.shadowRoot;
    if (shadow) found.push(...all(selector, shadow));
  }
  return found;
}

// Um player escondido pode deixar o título antigo na página.
const text = (selector: string) =>
  all(selector)
    .filter((el) => el.checkVisibility({ visibilityProperty: true }))
    .map((el) => el.textContent?.trim().replace(/\s+/g, " ") ?? "")
    .find(Boolean)
    ?.slice(0, 200) ?? null;

// O maior vídeo visível, tocando de preferência. O player escondido continua
// vivo ao ir para a busca e não conta.
function mainVideo(): HTMLVideoElement | undefined {
  const area = (v: HTMLVideoElement) => v.clientWidth * v.clientHeight;
  return (all("video") as HTMLVideoElement[])
    .filter(
      (v) =>
        v.duration >= MIN_DURATION &&
        v.currentTime > 0 &&
        area(v) > 0 &&
        v.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
    )
    .sort(
      (a, b) => Number(a.paused) - Number(b.paused) || area(b) - area(a),
    )[0];
}

let state = EMPTY_STATE;
let badge: string | null = null;

function read() {
  const video = mainVideo();
  if (!video) return;
  state = observe(state, {
    path: location.pathname,
    title: text(TITLE),
    episodeInfo: text(EPISODE_INFO),
    duration: Math.round(video.duration),
    time: Math.round(video.currentTime),
  });
  // O aviso no ícone: o que está no fim, senão o que acabou de terminar.
  const { current, previous } = state;
  const done = current && progress(current) >= FINISHED ? current : previous;
  const key = done ? videoKey(done) : null;
  if (key !== badge) {
    badge = key;
    void chrome.runtime.sendMessage<BackgroundRequest>({ type: "badge", key });
  }
}

const timer = setInterval(() => {
  // A extensão foi recarregada ou removida: este script ficou órfão.
  if (!chrome.runtime?.id) return clearInterval(timer);
  read();
}, 2000);

chrome.runtime.onMessage.addListener(
  (message: ContentRequest, _sender, respond) => {
    if (message.type !== "state") return;
    // Reenvia o aviso: a extensão pode ter sido conectada depois dele.
    badge = null;
    read();
    respond(state);
  },
);
