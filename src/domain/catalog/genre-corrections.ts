import { setTitleGenreInputSchema, titleIdSchema } from "@/contracts/catalog";
import { fail, ok, type Result } from "../result";

// Correção de gêneros por quem administra (#468). Regras em
// docs/regras-de-negocio.md, seção Catálogo. O banco decide (RLS só deixa
// admin escrever); aqui se valida a entrada e se responde com clareza.

export type TitleGenre = {
  genreId: string;
  name: string;
  // Se o gênero vale hoje para o título, já com as correções.
  present: boolean;
  // Se o provedor do catálogo manda este gênero para o título.
  fromProvider: boolean;
};

export interface GenreCorrectionRepository {
  isAdmin(): Promise<boolean>;
  // Todos os gêneros do catálogo, por nome. `null` se o título não existe.
  listTitleGenres(titleId: string): Promise<TitleGenre[] | null>;
  // 'not_found' se o título ou o gênero não existe.
  setTitleGenre(
    titleId: string,
    genreId: string,
    present: boolean,
  ): Promise<"ok" | "not_found">;
}

export type GenreCorrectionErrorCode =
  "INVALID_INPUT" | "FORBIDDEN" | "NOT_FOUND";

type Deps = { corrections: GenreCorrectionRepository };

async function adminOnly(deps: Deps) {
  return (await deps.corrections.isAdmin())
    ? null
    : fail("FORBIDDEN", "Só quem administra pode fazer isto.");
}

export async function listTitleGenres(
  deps: Deps,
  input: unknown,
): Promise<Result<{ genres: TitleGenre[] }, GenreCorrectionErrorCode>> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = titleIdSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Título inválido.");
  const genres = await deps.corrections.listTitleGenres(parsed.data.titleId);
  return genres ? ok({ genres }) : fail("NOT_FOUND", "Título não encontrado.");
}

export async function setTitleGenre(
  deps: Deps,
  input: unknown,
): Promise<Result<{ titleId: string }, GenreCorrectionErrorCode>> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = setTitleGenreInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  const { titleId, genreId, present } = parsed.data;
  const result = await deps.corrections.setTitleGenre(
    titleId,
    genreId,
    present,
  );
  if (result === "not_found") {
    return fail("NOT_FOUND", "Título ou gênero não encontrado.");
  }
  return ok({ titleId });
}
