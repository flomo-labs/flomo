"use server";

import { getCurrentUser } from "@/app/_auth/session";
import type { PersonLibraryItem } from "@/domain/library/person-library";
import type {
  LibraryContentResult,
  LibraryRequest,
} from "../_library/library-content";
import { readPersonLibraryContent } from "./person-library-queries";

// Os pedidos da tela depois do primeiro. A permissão é conferida a cada um.
export async function loadPersonLibraryContent(
  handle: string,
  request: LibraryRequest,
): Promise<LibraryContentResult<PersonLibraryItem>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "UNAUTHENTICATED" };
  const content = request
    ? await readPersonLibraryContent(user, handle, request)
    : null;
  return content ? { ok: true, content } : { ok: false, code: "UNAVAILABLE" };
}
