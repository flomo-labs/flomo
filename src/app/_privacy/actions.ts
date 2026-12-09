"use server";

import { revalidatePath } from "next/cache";
import { type UseCaseError } from "@/domain/result";
import {
  saveActivityPrivacy,
  type SaveActivityPrivacyErrorCode,
} from "@/domain/privacy/activity-privacy";
import { withUser } from "@/infra/db/client";
import { createActivityPrivacyRepository } from "@/infra/db/activity-privacy-repository";
import { getCurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";
import { today } from "./today";

export type ActivityPrivacyFormState = {
  error?: UseCaseError<SaveActivityPrivacyErrorCode | "UNAUTHENTICATED">;
  saved?: boolean;
};

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

// Camada fina (ADR-004): resolve o usuário, chama o caso de uso e traduz o
// resultado. Só quem tem a funcionalidade liberada grava.
export async function saveActivityPrivacyAction(
  _prev: ActivityPrivacyFormState,
  formData: FormData,
): Promise<ActivityPrivacyFormState> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: {
        code: "UNAUTHENTICATED",
        message: "Sua sessão expirou. Entre de novo.",
      },
    };
  }
  if (!(await featureEnabled("atividade-amigos"))) {
    return {
      error: { code: "INVALID_INPUT", message: "Confira os dados." },
    };
  }
  const result = await withUser(user.claims, (tx) =>
    saveActivityPrivacy(
      { privacy: createActivityPrivacyRepository(tx) },
      { id: user.id },
      {
        birthDate: text(formData, "birthDate"),
        watched: formData.get("watched") === "on",
        ratings: formData.get("ratings") === "on",
        likes: formData.get("likes") === "on",
        comments: formData.get("comments") === "on",
      },
      today(),
    ),
  );
  if (!result.ok) return { error: result.error };
  revalidatePath("/configuracoes/privacidade");
  return { saved: true };
}
