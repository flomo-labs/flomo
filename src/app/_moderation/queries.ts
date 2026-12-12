import "server-only";
import { cache } from "react";
import {
  getNoticeSummary,
  listMyNotices,
} from "@/domain/moderation/moderation";
import type {
  ModerationNotice,
  MyRestriction,
  NoticeSummary,
  SanctionNotice,
} from "@/domain/moderation/ports";
import {
  getMyRestriction,
  listMySanctionNotices,
} from "@/domain/moderation/sanctions";
import { withUser } from "@/infra/db/client";
import { createModerationRepository } from "@/infra/db/moderation-repository";
import type { CurrentUser } from "../_auth/session";

// Leituras do aviso de moderação (#799); as escritas ficam em actions.ts.

export function loadMyNotices(user: CurrentUser): Promise<ModerationNotice[]> {
  return withUser(user.claims, (tx) =>
    listMyNotices({ moderation: createModerationRepository(tx) }),
  );
}

// Uma leitura por requisição para o ponto do menu; se falhar, o cabeçalho
// segue sem indicador.
export const loadNoticeSummary = cache(
  async (user: CurrentUser): Promise<NoticeSummary> => {
    try {
      return await withUser(user.claims, (tx) =>
        getNoticeSummary({ moderation: createModerationRepository(tx) }),
      );
    } catch {
      return { total: 0, unseen: 0 };
    }
  },
);

// Sanções da própria pessoa (#801), com a contestação de cada uma.
export function loadMySanctionNotices(
  user: CurrentUser,
): Promise<SanctionNotice[]> {
  return withUser(user.claims, (tx) =>
    listMySanctionNotices({ moderation: createModerationRepository(tx) }),
  );
}

// Restrição ativa (suspensão ou banimento), uma leitura por requisição. Se a
// leitura falhar, a pessoa segue sem restrição na tela: quem barra a escrita é
// o banco (SN001), não a interface.
export const loadMyRestriction = cache(
  async (user: CurrentUser): Promise<MyRestriction> => {
    try {
      return await withUser(user.claims, (tx) =>
        getMyRestriction({ moderation: createModerationRepository(tx) }),
      );
    } catch {
      return null;
    }
  },
);
