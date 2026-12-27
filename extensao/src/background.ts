// Service worker: guarda o token, chama a API e põe o aviso no ícone.
import { checkToken, markWatched } from "./api";
import type { BackgroundRequest, BackgroundResponse } from "./messages";
import { getToken, wasMarked } from "./storage";

// Endereço do Flomo, definido no build.
declare const FLOMO_URL: string;

// Os scripts de conteúdo não leem o token.
void chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

async function handle(
  message: Exclude<BackgroundRequest, { type: "badge" }>,
): Promise<BackgroundResponse> {
  if (message.type === "connect") {
    const result = await checkToken(FLOMO_URL, message.token);
    if (result.status === "connected") {
      await chrome.storage.local.set({ token: message.token });
    }
    return result;
  }
  if (message.type === "disconnect") {
    await chrome.storage.local.clear();
    await chrome.storage.session.clear();
    return { status: "connected" };
  }
  const token = await getToken();
  return token
    ? markWatched(FLOMO_URL, token, message.input)
    : { status: "error", code: "UNAUTHORIZED", message: "Conecte a extensão." };
}

async function showBadge(tabId: number, key: string | null) {
  const show = key !== null && !(await wasMarked(key)) && (await getToken());
  await chrome.action.setBadgeText({ tabId, text: show ? "1" : "" });
}

chrome.runtime.onMessage.addListener(
  (message: BackgroundRequest, sender, respond) => {
    if (message.type === "badge") {
      if (sender.tab?.id !== undefined) {
        void showBadge(sender.tab.id, message.key);
      }
      return;
    }
    // Só as páginas da própria extensão pedem para conectar ou marcar.
    if (!sender.url?.startsWith(chrome.runtime.getURL(""))) return;
    handle(message).then(respond, () =>
      respond({
        status: "error",
        code: "UNKNOWN",
        message: "Algo deu errado. Tente de novo.",
      }),
    );
    return true;
  },
);
