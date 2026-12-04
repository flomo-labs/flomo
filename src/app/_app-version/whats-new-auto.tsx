"use client";

import { WhatsNewDialog } from "@/components/whats-new/whats-new-dialog";
import type { WhatsNewEntry } from "@/content/whats-new";
import { markCurrentVersionSeen } from "./actions";

// Abre "O que há de novo" sozinho e, ao fechar, grava a versão atual como vista
// (#231). Se a gravação falhar o diálogo só voltará numa próxima entrada: não
// vale incomodar a pessoa com erro por isso.
export function WhatsNewAuto({ entry }: { entry: WhatsNewEntry }) {
  return (
    <WhatsNewDialog
      entry={entry}
      defaultOpen
      onClose={() => {
        void markCurrentVersionSeen();
      }}
    />
  );
}
