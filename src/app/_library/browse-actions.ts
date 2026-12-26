"use server";

import { getCurrentUser } from "@/app/_auth/session";
import type { LibraryContent, LibraryRequest } from "./library-content";
import { readLibraryContent } from "./library-reads";

export type LibraryContentResult =
  | { ok: true; content: LibraryContent }
  | { ok: false; code: "UNAUTHENTICATED" | "UNAVAILABLE" };

// Os pedidos da tela depois do primeiro (outro filtro, próximo lote). Só lê a
// biblioteca de quem está logado.
export async function loadLibraryContent(
  request: LibraryRequest,
): Promise<LibraryContentResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };
  const content = request ? await readLibraryContent(user, request) : null;
  return content ? { ok: true, content } : { ok: false, code: "UNAVAILABLE" };
}
