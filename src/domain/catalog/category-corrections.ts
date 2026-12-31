import {
  setTitleCategoryInputSchema,
  titleIdSchema,
  type TitleCategory,
} from "@/contracts/catalog";
import { fail, ok, type Result } from "../result";

// Correção de categoria por quem administra (#92). O banco decide (RLS só
// deixa admin escrever); aqui se valida a entrada e se responde com clareza.

const CATEGORIES_BY_MEDIA: Record<"movie" | "tv", readonly TitleCategory[]> = {
  movie: ["movie", "anime", "documentary"],
  tv: ["series", "soap_opera", "anime", "tv_show", "documentary"],
};

export type TitleCategoryState = {
  mediaType: "movie" | "tv";
  // Calculada a partir do provedor; nula se o título não foi classificado.
  automatic: TitleCategory | null;
  correction: TitleCategory | null;
};

export type TitleCategoryOptions = TitleCategoryState & {
  options: readonly TitleCategory[];
};

export interface CategoryCorrectionRepository {
  isAdmin(): Promise<boolean>;
  // `null` se o título não existe.
  readTitleCategory(titleId: string): Promise<TitleCategoryState | null>;
  // Com `null`, apaga a correção.
  saveCorrection(
    titleId: string,
    category: TitleCategory | null,
  ): Promise<void>;
}

export type CategoryCorrectionErrorCode =
  "INVALID_INPUT" | "FORBIDDEN" | "NOT_FOUND";

type Deps = { categories: CategoryCorrectionRepository };

async function adminOnly(deps: Deps) {
  return (await deps.categories.isAdmin())
    ? null
    : fail("FORBIDDEN", "Só quem administra pode fazer isto.");
}

export async function getTitleCategory(
  deps: Deps,
  input: unknown,
): Promise<Result<TitleCategoryOptions, CategoryCorrectionErrorCode>> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = titleIdSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Título inválido.");
  const state = await deps.categories.readTitleCategory(parsed.data.titleId);
  if (!state) return fail("NOT_FOUND", "Título não encontrado.");
  return ok({ ...state, options: CATEGORIES_BY_MEDIA[state.mediaType] });
}

// A correção só existe quando difere do cálculo: voltar a ele apaga a linha.
export async function setTitleCategory(
  deps: Deps,
  input: unknown,
): Promise<Result<{ titleId: string }, CategoryCorrectionErrorCode>> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = setTitleCategoryInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  const { titleId, category } = parsed.data;
  const state = await deps.categories.readTitleCategory(titleId);
  if (!state) return fail("NOT_FOUND", "Título não encontrado.");
  if (!CATEGORIES_BY_MEDIA[state.mediaType].includes(category)) {
    return fail("INVALID_INPUT", "Categoria não vale para este título.");
  }
  await deps.categories.saveCorrection(
    titleId,
    category === state.automatic ? null : category,
  );
  return ok({ titleId });
}
