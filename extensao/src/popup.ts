import type { CatalogRef } from "../../src/domain/catalog/types";
import type { ExtensionWatchedInput } from "../../src/contracts/extension";
import type { ApiResult } from "./api";
import { progress, videoKey, type State, type Video } from "./detector";
import type { BackgroundRequest, ContentRequest } from "./messages";
import {
  forgetChoice,
  getChoice,
  getToken,
  rememberMarked,
  saveChoice,
  wasMarked,
} from "./storage";

declare const FLOMO_URL: string;

type Child = Node | string | null;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null));
  return node;
}

const main = document.getElementById("main")!;

const send = (message: BackgroundRequest) =>
  chrome.runtime.sendMessage<BackgroundRequest, ApiResult>(message);

const link = (path: string, label: string) =>
  el(
    "a",
    { href: `${FLOMO_URL}${path}`, target: "_blank", rel: "noreferrer" },
    label,
  );

function showConnect(problem = "") {
  const token = el("input", {
    id: "token",
    type: "password",
    autocomplete: "off",
    spellcheck: false,
    required: true,
  });
  const consent = el("input", { type: "checkbox", required: true });
  const status = el("p", { className: "error", role: "alert" }, problem);
  const button = el("button", { className: "primary" }, "Conectar");
  const form = el(
    "form",
    {},
    el("h1", {}, "Conectar ao Flomo"),
    el(
      "p",
      {},
      "Gere um token em ",
      link("/configuracoes/extensao", "Configurações do Flomo"),
      " e cole abaixo.",
    ),
    el("label", { htmlFor: "token" }, "Token"),
    token,
    el(
      "label",
      { className: "consent" },
      consent,
      el(
        "span",
        {},
        "Aceito que a extensão leia o player do Prime Video e envie ao Flomo o título, a temporada, o episódio e a duração do que eu pedir para marcar. ",
        link("/privacidade", "Política de privacidade"),
      ),
    ),
    status,
    button,
  );
  form.onsubmit = async (event) => {
    event.preventDefault();
    button.disabled = true;
    button.textContent = "Conectando…";
    status.textContent = "";
    const result = await send({ type: "connect", token: token.value.trim() });
    if (result.status === "connected") return void load();
    button.disabled = false;
    button.textContent = "Conectar";
    status.textContent = result.status === "error" ? result.message : "";
  };
  main.replaceChildren(form);
}

const minutes = (seconds: number) => `${Math.floor(seconds / 60)} min`;

const numberField = (label: string, value: number | undefined, min: number) => {
  const input = el("input", {
    type: "number",
    min: String(min),
    step: "1",
    required: true,
    value: value === undefined ? "" : String(value),
  });
  return { input, field: el("label", {}, label, input) };
};

async function videoCard(
  video: Video,
  heading: string,
  tabId: number,
): Promise<HTMLElement> {
  const card = el("form", { className: "card" });
  const status = el("p", { role: "status" });
  const extra = el("div", { className: "stack" });
  const button = el("button", { className: "primary" }, "Marcar como assistido");

  const isTv = video.mediaType === "tv";
  // Os números só viram campos quando podem estar errados.
  const editable = isTv && (video.suggested || video.episode === undefined);
  const season = numberField("Temporada", video.season, 0);
  const episode = numberField("Episódio", video.episode, 1);

  const done = () => {
    button.remove();
    extra.replaceChildren();
  };

  // O que será enviado, já com a correção feita nos campos.
  const corrected = (): Video =>
    editable
      ? {
          ...video,
          season: Number(season.input.value),
          episode: Number(episode.input.value),
        }
      : video;

  async function mark(ref?: CatalogRef) {
    // Os botões de título também passam por aqui, fora do envio do formulário.
    if (!card.reportValidity()) return;
    const sent = corrected();
    const chosen = ref ?? (await getChoice(sent));
    const input: ExtensionWatchedInput = {
      mediaType: sent.mediaType,
      title: sent.title,
      ...(isTv ? { season: sent.season, episode: sent.episode } : null),
      durationSeconds: sent.duration,
      ...(chosen ? { ref: chosen } : null),
    };
    button.disabled = true;
    extra.replaceChildren();
    status.className = "";
    status.textContent = "Marcando…";
    const result = await send({ type: "mark", input });
    button.disabled = false;
    if (result.status === "marked" || result.status === "already_marked") {
      if (ref) await saveChoice(sent, ref);
      await rememberMarked(sent);
      // A sugestão corrigida também não volta a ser oferecida.
      // Sem o número do episódio, a chave valeria para a série toda.
      if (!isTv || video.episode !== undefined) await rememberMarked(video);
      await chrome.action.setBadgeText({ tabId, text: "" });
      status.textContent =
        result.status === "marked"
          ? "Marcado no Flomo."
          : "Já estava marcado no Flomo.";
      return done();
    }
    if (result.status === "ambiguous") {
      status.textContent = "Há mais de um título com esse nome. Qual é?";
      button.remove();
      extra.replaceChildren(
        ...result.candidates.map((candidate) => {
          const details = [
            candidate.year,
            candidate.runtime && `${candidate.runtime} min`,
            candidate.originalTitle !== candidate.title &&
              candidate.originalTitle,
          ].filter(Boolean);
          const option = el(
            "button",
            { type: "button", className: "option" },
            el("strong", {}, candidate.title),
            el("span", {}, details.join(" · ")),
          );
          option.onclick = () => void mark(candidate.ref);
          return option;
        }),
      );
      return;
    }
    if (result.status !== "error") return;
    if (result.code === "UNAUTHORIZED") return showConnect(result.message);
    status.className = "error";
    status.textContent = result.message;
    // O título lembrado pode ser o errado.
    if (chosen) {
      const other = el(
        "button",
        { type: "button", className: "plain" },
        "Escolher outro título",
      );
      other.onclick = async () => {
        await forgetChoice(sent);
        await mark();
      };
      extra.replaceChildren(other);
    }
  }

  card.onsubmit = (event) => {
    event.preventDefault();
    void mark();
  };

  card.append(
    el("p", { className: "overline" }, heading),
    el("h2", {}, video.title),
    el(
      "p",
      { className: "muted" },
      !isTv
        ? "Filme"
        : editable
          ? "Série"
          : `Temporada ${video.season}, episódio ${video.episode}`,
      ` · ${minutes(video.time)} de ${minutes(video.duration)}`,
    ),
  );
  if (editable) {
    card.append(
      el(
        "p",
        {},
        video.suggested
          ? "Episódio seguinte, sugerido. Confira antes de marcar."
          : "Informe o episódio.",
      ),
      el("div", { className: "numbers" }, season.field, episode.field),
    );
  }
  card.append(status, extra);

  if (await wasMarked(videoKey(video))) {
    status.textContent = "Marcado no Flomo.";
  } else {
    card.append(button);
    if (await getChoice(video)) {
      const other = el(
        "button",
        { type: "button", className: "plain" },
        "Não é este título? Escolher outro",
      );
      other.onclick = async () => {
        await forgetChoice(video);
        other.remove();
        await mark();
      };
      extra.append(other);
    }
  }
  return card;
}

async function readTab(): Promise<{ tabId: number; state: State } | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) return null;
  try {
    const state = await chrome.tabs.sendMessage<ContentRequest, State>(tab.id, {
      type: "state",
    });
    return { tabId: tab.id, state };
  } catch {
    return null;
  }
}

async function load() {
  if (!(await getToken())) return showConnect();

  const found = await readTab();
  const cards: HTMLElement[] = [];
  if (found) {
    const { current, previous } = found.state;
    if (current) {
      const heading =
        progress(current) >= 0.8 ? "Terminando" : "Assistindo agora";
      cards.push(await videoCard(current, heading, found.tabId));
    }
    if (previous) {
      cards.push(await videoCard(previous, "Assistido antes", found.tabId));
    }
  }

  const disconnect = el(
    "button",
    { type: "button", className: "plain" },
    "Desconectar",
  );
  disconnect.onclick = async () => {
    await send({ type: "disconnect" });
    showConnect();
  };

  main.replaceChildren(
    ...(cards.length
      ? cards
      : [
          el("h1", {}, found ? "Nada reconhecido ainda" : "Abra o Prime Video"),
          el(
            "p",
            { className: "muted" },
            found
              ? "Dê play e mova o mouse sobre o vídeo, para o player mostrar o título."
              : "Se ele já está aberto, recarregue a página e tente de novo.",
          ),
        ]),
    el("footer", {}, link("/privacidade", "Privacidade"), disconnect),
  );
}

void load();
