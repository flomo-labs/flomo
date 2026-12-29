"use server";

import { updateTag } from "next/cache";
import {
  listTitleGenres,
  setTitleGenre as setTitleGenreUseCase,
  type GenreCorrectionErrorCode,
  type TitleGenre,
} from "@/domain/catalog/genre-corrections";
import { fail, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createGenreCorrectionRepository } from "@/infra/db/genre-correction-repository";
import { getCurrentUser } from "../_auth/session";
import { titleCacheTag } from "./title-cache-tag";

// Correção de gêneros por quem administra (#468). Camada fina (ADR-004): o caso
// de uso confere o cargo `admin` (Server Actions aceitam POST direto) e o banco
// decide por último (RLS).

const SESSION_EXPIRED = "Sua sessão expirou. Entre de novo.";

export async function loadTitleGenres(
  titleId: string,
): Promise<
  Result<{ genres: TitleGenre[] }, GenreCorrectionErrorCode | "UNAUTHENTICATED">
> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", SESSION_EXPIRED);
  return withUser(user.claims, (tx) =>
    listTitleGenres(
      { corrections: createGenreCorrectionRepository(tx) },
      { titleId },
    ),
  );
}

export async function setTitleGenre(
  input: unknown,
): Promise<
  Result<{ titleId: string }, GenreCorrectionErrorCode | "UNAUTHENTICATED">
> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", SESSION_EXPIRED);
  const result = await withUser(user.claims, (tx) =>
    setTitleGenreUseCase(
      { corrections: createGenreCorrectionRepository(tx) },
      input,
    ),
  );
  // A página do título guarda o título por horas: sem isto a correção demora.
  if (result.ok) updateTag(titleCacheTag(result.value.titleId));
  return result;
}
