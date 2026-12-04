import { hasNewerVersion } from "@/contracts/app-version";
import { whatsNewFor } from "@/content/whats-new";
import { loadAppVersionState } from "./actions";
import { WhatsNewAuto } from "./whats-new-auto";

// Colocado no layout: decide, no servidor, se a primeira entrada depois de uma
// atualização abre "O que há de novo". Só abre com conta que já tem versão vista
// menor que a atual (nunca na configuração inicial, nem para visitante) e com
// novidades escritas para a versão atual. O tour (#229) ainda não existe:
// quando existir, ele tem precedência aqui e as novidades ficam para a
// entrada seguinte.
export async function WhatsNewHost() {
  const state = await loadAppVersionState();
  if (!state.ok || !hasNewerVersion(state.value)) return null;
  const entry = whatsNewFor(state.value.currentVersion);
  return entry ? <WhatsNewAuto entry={entry} /> : null;
}
