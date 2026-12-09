"use server";

import { revalidatePath } from "next/cache";
import { type UseCaseError } from "@/domain/result";
import {
  saveBirthDate,
  setActivityShare,
  type SaveBirthDateErrorCode,
} from "@/domain/privacy/activity-privacy";
import type { ActivityShareKey } from "@/contracts/activity-privacy";
import { withUser } from "@/infra/db/client";
import { createActivityPrivacyRepository } from "@/infra/db/activity-privacy-repository";
import { getCurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";
import { today } from "./today";

const FEATURE = "atividade-amigos";

export type BirthDateFormState = {
  error?: UseCaseError<SaveBirthDateErrorCode | "UNAUTHENTICATED">;
  saved?: boolean;
};

// Camada fina (ADR-004): resolve o usuário, confere a funcionalidade e chama o
// caso de uso. Só quem tem a funcionalidade liberada grava.
export async function saveBirthDateAction(
  _prev: BirthDateFormState,
  formData: FormData,
): Promise<BirthDateFormState> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: {
        code: "UNAUTHENTICATED",
        message: "Sua sessão expirou. Entre de novo.",
      },
    };
  }
  if (!(await featureEnabled(FEATURE))) {
    return { error: { code: "INVALID_INPUT", message: "Confira a data." } };
  }
  const value = formData.get("birthDate");
  const result = await withUser(user.claims, (tx) =>
    saveBirthDate(
      { privacy: createActivityPrivacyRepository(tx) },
      { id: user.id },
      { birthDate: typeof value === "string" ? value : "" },
      today(),
    ),
  );
  if (!result.ok) return { error: result.error };
  revalidatePath("/configuracoes/privacidade");
  revalidatePath("/configuracoes/conta");
  return { saved: true };
}

export type ActivityShareResult = { ok: boolean };

// Salva um interruptor na hora em que a pessoa o muda.
export async function setActivityShareAction(
  key: ActivityShareKey,
  value: boolean,
): Promise<ActivityShareResult> {
  const user = await getCurrentUser();
  if (!user || !(await featureEnabled(FEATURE))) return { ok: false };
  const result = await withUser(user.claims, (tx) =>
    setActivityShare(
      { privacy: createActivityPrivacyRepository(tx) },
      { id: user.id },
      { key, value },
      today(),
    ),
  );
  if (!result.ok) return { ok: false };
  revalidatePath("/configuracoes/privacidade");
  return { ok: true };
}
