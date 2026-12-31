"use server";

import { updateTag } from "next/cache";
import {
  getTitleCategory,
  setTitleCategory as setTitleCategoryUseCase,
  type CategoryCorrectionErrorCode,
  type TitleCategoryOptions,
} from "@/domain/catalog/category-corrections";
import { fail, type Result } from "@/domain/result";
import { createCategoryCorrectionRepository } from "@/infra/db/category-correction-repository";
import { withUser } from "@/infra/db/client";
import { getCurrentUser } from "../_auth/session";
import { titleCacheTag } from "./title-cache-tag";

// Correção de categoria por quem administra (#92). Camada fina (ADR-004): o
// caso de uso confere o cargo e o banco decide por último (RLS).

const SESSION_EXPIRED = "Sua sessão expirou. Entre de novo.";

export async function loadTitleCategory(
  titleId: string,
): Promise<
  Result<TitleCategoryOptions, CategoryCorrectionErrorCode | "UNAUTHENTICATED">
> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", SESSION_EXPIRED);
  return withUser(user.claims, (tx) =>
    getTitleCategory(
      { categories: createCategoryCorrectionRepository(tx) },
      { titleId },
    ),
  );
}

export async function setTitleCategory(
  input: unknown,
): Promise<
  Result<{ titleId: string }, CategoryCorrectionErrorCode | "UNAUTHENTICATED">
> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", SESSION_EXPIRED);
  const result = await withUser(user.claims, (tx) =>
    setTitleCategoryUseCase(
      { categories: createCategoryCorrectionRepository(tx) },
      input,
    ),
  );
  // A página do título guarda o título por horas: sem isto a correção demora.
  if (result.ok) updateTag(titleCacheTag(result.value.titleId));
  return result;
}
