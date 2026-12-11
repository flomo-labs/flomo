"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type UseCaseError } from "@/domain/result";
import {
  saveBirthDate,
  setActivityShare,
  type SaveBirthDateErrorCode,
} from "@/domain/privacy/activity-privacy";
import type { ActivityShareKey } from "@/contracts/activity-privacy";
import { withUser } from "@/infra/db/client";
import { createActivityPrivacyRepository } from "@/infra/db/activity-privacy-repository";
import { createLibraryPrivacyRepository } from "@/infra/db/library-privacy-repository";
import { setLibraryShare } from "@/domain/privacy/library-privacy";
import type { LibraryShareKey } from "@/contracts/library-privacy";
import { getCurrentUser } from "../_auth/session";
import { safeNextPath } from "../_auth/redirect";
import { featureEnabled } from "../_early-access/feature";
import { today } from "./today";

const FEATURE = "atividade-amigos";

export type BirthDateFormState = {
  error?: UseCaseError<SaveBirthDateErrorCode | "UNAUTHENTICATED">;
  saved?: boolean;
};

// Camada fina (ADR-004): resolve o usuário e chama o caso de uso. A data de
// nascimento vale para todos (ajusta as configurações iniciais da conta; a
// biblioteca no perfil, #760, não tem acesso antecipado).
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

// Primeiro acesso (e quem entra sem a data): a data é obrigatória, no mesmo
// passo em que se escolhe o nome de usuário. Vazia não passa; salva e segue
// para onde a pessoa ia.
export async function completeBirthDateAction(
  prev: BirthDateFormState,
  formData: FormData,
): Promise<BirthDateFormState> {
  const value = formData.get("birthDate");
  if (typeof value !== "string" || value.trim() === "") {
    return {
      error: {
        code: "INVALID_INPUT",
        message: "Informe a data de nascimento.",
      },
    };
  }
  const result = await saveBirthDateAction(prev, formData);
  if (!result.saved) return result;
  redirect(safeNextPath(formData.get("next")));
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

// Salva um interruptor da biblioteca no perfil na hora em que a pessoa o muda
// (#760): vale para todos, sem acesso antecipado.
export async function setLibraryShareAction(
  key: LibraryShareKey,
  value: boolean,
): Promise<ActivityShareResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  const result = await withUser(user.claims, (tx) =>
    setLibraryShare(
      { privacy: createLibraryPrivacyRepository(tx) },
      { id: user.id },
      { key, value },
      today(),
    ),
  );
  if (!result.ok) return { ok: false };
  revalidatePath("/configuracoes/privacidade");
  return { ok: true };
}
