import "server-only";
import { cache } from "react";
import {
  getNoticeSummary,
  listMyNotices,
} from "@/domain/moderation/moderation";
import type {
  ModerationNotice,
  NoticeSummary,
} from "@/domain/moderation/ports";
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
