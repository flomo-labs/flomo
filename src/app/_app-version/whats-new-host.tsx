import { latestWhatsNew, whatsNewToOpen } from "@/content/whats-new";
import { loadAppVersionState } from "./actions";
import { currentAppVersion } from "./current-version";
import { WhatsNewAuto } from "./whats-new-auto";

// Colocado no layout: decide, no servidor, se a primeira entrada depois de uma
// atualização abre "O que há de novo". Só abre com conta que já tem versão vista
// menor que a atual (nunca na configuração inicial, nem para visitante) e com
// novidades escritas mais novas que a versão vista (`whatsNewToOpen`). Sem
// nenhuma entrada até a versão atual, nem consulta o banco. O tour (#229) ainda
// não existe: quando existir, ele tem precedência aqui e as novidades ficam
// para a entrada seguinte.
export async function WhatsNewHost() {
  const version = currentAppVersion();
  if (!version || !latestWhatsNew(version)) return null;
  const state = await loadAppVersionState();
  if (!state.ok) return null;
  const entry = whatsNewToOpen(state.value);
  return entry ? <WhatsNewAuto entry={entry} /> : null;
}
