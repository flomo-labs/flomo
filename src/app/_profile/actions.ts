"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type UseCaseError } from "@/domain/result";
import {
  changeHandle,
  type ChangeHandleErrorCode,
} from "@/domain/profile/change-handle";
import { initializeAppVersionSeen } from "@/domain/app-version/app-version";
import { consumeActionLimit } from "@/infra/db/action-limit-repository";
import { withUser } from "@/infra/db/client";
import { createAppVersionSeenRepository } from "@/infra/db/app-version-seen-repository";
import { currentAppVersion } from "../_app-version/current-version";
import {
  AVATAR_MAX_INPUT_BYTES,
  changeAvatar,
  removeAvatar,
  type AvatarErrorCode,
} from "@/domain/profile/avatar";
import { SOCIAL_NETWORKS } from "@/contracts/profile";
import { updateProfile } from "@/domain/profile/profile-page";
import { createProfileRepository } from "@/infra/db/profile-repository";
import { createRateLimiter } from "@/lib/rate-limit";
import { createAvatarProcessor } from "@/infra/image/avatar-processor";
import { createAvatarStorage } from "@/infra/storage/supabase/avatars";
import { safeNextPath } from "../_auth/redirect";
import {
  saveBirthDateAction,
  type BirthDateFormState,
} from "../_privacy/actions";
import { findOwnProfile } from "@/infra/db/profile-repository";
import { getCurrentUser } from "../_auth/session";
import {
  ACCOUNT_RESTRICTED,
  guardRestriction,
} from "../_moderation/restriction-guard";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

export type HandleFormState = {
  error?: UseCaseError<
    ChangeHandleErrorCode | "UNAUTHENTICATED" | typeof ACCOUNT_RESTRICTED
  >;
  savedHandle?: string;
  // O que foi digitado: o React limpa o formulário ao fim da ação, e o campo
  // volta com este valor.
  submitted?: string;
};

function submittedHandle(formData: FormData) {
  const value = formData.get("handle");
  return typeof value === "string" ? value : undefined;
}

// Camada fina (ADR-004): resolve o usuário, chama o caso de uso e traduz o
// resultado. A regra fica em domain/profile/change-handle.ts.
async function runChangeHandle(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false as const,
      error: {
        code: "UNAUTHENTICATED" as const,
        message: "Sua sessão expirou. Entre de novo.",
      },
    };
  }
  return guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      changeHandle(
        { profiles: createProfileRepository(tx) },
        { id: user.id },
        { handle: formData.get("handle") },
      ),
    ),
  );
}

// Configuração inicial concluída: a conta começa com a versão atual como vista,
// para não ver "O que há de novo" junto do tour (#231). Não mexe em registro que
// já existe. Falha aqui não pode barrar a configuração, mas fica registrada: sem
// o registro, `hasNewerVersion` é falso e a conta não recebe o diálogo.
async function markVersionSeenOnSetup() {
  try {
    const user = await getCurrentUser();
    if (!user) return;
    const result = await withUser(user.claims, (tx) =>
      initializeAppVersionSeen(
        { appVersions: createAppVersionSeenRepository(tx) },
        { id: user.id },
        currentAppVersion(),
      ),
    );
    if (!result.ok) {
      console.error("app_version_seen: versão atual inválida", result.error);
    }
  } catch (error) {
    console.error("app_version_seen: falha ao iniciar a versão vista", error);
  }
}

// Primeiro acesso: salva o handle definitivo e segue para o passo seguinte
// (data de nascimento) ou para onde o usuário ia.
export async function chooseHandle(
  _prev: HandleFormState,
  formData: FormData,
): Promise<HandleFormState> {
  const result = await runChangeHandle(formData);
  if (!result.ok)
    return { error: result.error, submitted: submittedHandle(formData) };
  await markVersionSeenOnSetup();
  // Volta a /cadastro: falta a data de nascimento, ou, se já existe, a página
  // segue para o destino.
  // `etapa` deixa o endereço diferente do atual: redirecionar para a mesma
  // URL não atualizava a tela, e o campo ficava vazio sem nada acontecer.
  redirect(
    `/cadastro?next=${encodeURIComponent(safeNextPath(formData.get("next")))}&etapa=dados`,
  );
}

// Segundo passo do primeiro acesso: nome de exibição e data de nascimento
// (obrigatória). Salva a data, depois o nome (só se mudou) e segue para o
// destino. Sem data, nada é salvo.
export async function completeSetup(
  prev: BirthDateFormState,
  formData: FormData,
): Promise<BirthDateFormState> {
  const birth = formData.get("birthDate");
  if (typeof birth !== "string" || birth.trim() === "") {
    return {
      error: {
        code: "INVALID_INPUT",
        message: "Informe a data de nascimento.",
      },
    };
  }
  const result = await saveBirthDateAction(prev, formData);
  if (!result.saved) return result;
  const user = await getCurrentUser();
  const typed = formData.get("displayName");
  if (user && typeof typed === "string") {
    const updated = await withUser(user.claims, async (tx) => {
      const own = await findOwnProfile(tx, user.id);
      if (!own || typed.trim() === (own.displayName ?? "")) return { ok: true };
      return updateProfile({ profiles: createProfileRepository(tx) }, user, {
        displayName: typed,
        bio: own.bio ?? "",
        isPrivate: own.isPrivate,
      });
    });
    if (!updated.ok) {
      return {
        error: {
          code: "INVALID_INPUT",
          message: "Confira o nome de exibição.",
        },
      };
    }
  }
  redirect(safeNextPath(formData.get("next")));
}

// Troca a qualquer momento, nas configurações.
export async function updateHandle(
  _prev: HandleFormState,
  formData: FormData,
): Promise<HandleFormState> {
  const result = await runChangeHandle(formData);
  if (!result.ok)
    return { error: result.error, submitted: submittedHandle(formData) };
  return { savedHandle: result.value.handle, submitted: result.value.handle };
}

export type ProfileFormState = {
  error?: UseCaseError<
    | "INVALID_INPUT"
    | "PROFILE_NOT_FOUND"
    | "UNAUTHENTICATED"
    | typeof ACCOUNT_RESTRICTED
  >;
  saved?: boolean;
  // O que foi enviado: o React limpa o formulário ao fim da ação.
  submitted?: {
    displayName: string;
    bio: string;
    isPrivate: boolean;
    // Nome de usuário digitado em cada rede (chave = rede; vazio = sem link).
    social: Record<string, string>;
  };
};

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

// Nome de exibição, bio e privacidade, nas configurações.
export async function saveProfile(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const social = Object.fromEntries(
    SOCIAL_NETWORKS.map((n) => [n.key, text(formData, `social_${n.key}`)]),
  );
  const submitted = {
    displayName: text(formData, "displayName"),
    bio: text(formData, "bio"),
    isPrivate: formData.get("isPrivate") === "on",
    social,
  };
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: {
        code: "UNAUTHENTICATED",
        message: "Sua sessão expirou. Entre de novo.",
      },
      submitted,
    };
  }
  // Só entram as redes preenchidas; a lista inteira troca a anterior.
  const socialLinks = SOCIAL_NETWORKS.flatMap((n) =>
    social[n.key].trim() === ""
      ? []
      : [{ network: n.key, username: social[n.key] }],
  );
  const result = await guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      updateProfile({ profiles: createProfileRepository(tx) }, user, {
        ...submitted,
        socialLinks,
      }),
    ),
  );
  if (!result.ok) return { error: result.error, submitted };
  revalidatePath("/perfil/[handle]", "page");
  return {
    saved: true,
    submitted: {
      displayName: result.value.displayName ?? "",
      bio: result.value.bio ?? "",
      isPrivate: result.value.isPrivate,
      social: Object.fromEntries(
        SOCIAL_NETWORKS.map((n) => [
          n.key,
          result.value.socialLinks?.find((l) => l.network === n.key)
            ?.username ?? "",
        ]),
      ),
    },
  };
}

export type AvatarFormState = {
  error?: UseCaseError<
    | AvatarErrorCode
    | "UNAUTHENTICATED"
    | "RATE_LIMITED"
    | typeof ACCOUNT_RESTRICTED
  >;
  avatarUrl?: string | null;
};

// Enviar, trocar e remover a foto do perfil (#744), aberto a todos.
// Freio por usuário: cada envio decodifica e grava uma imagem. Envio e
// remoção dividem o mesmo contador, para alternar não burlar o limite. São
// dois freios: o da memória de cada instância (src/lib/rate-limit.ts), que
// barra rajadas sem ir ao banco, e o do banco, que vale entre todas (#751).
const checkAvatarRate = createRateLimiter({
  limit: 10,
  windowMs: 60_000,
  maxKeys: 5000,
});

async function avatarUser() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: {
        code: "UNAUTHENTICATED" as const,
        message: "Sua sessão expirou. Entre de novo.",
      },
    };
  }
  if (
    !checkAvatarRate(user.id, Date.now()).allowed ||
    !(await consumeActionLimit(user.claims, "avatar"))
  ) {
    return {
      error: {
        code: "RATE_LIMITED" as const,
        message: RATE_LIMITED_MESSAGE,
      },
    };
  }
  return { user };
}

// Recebe o campo `photo` (arquivo já recortado e reduzido no navegador). A
// regra (limite, reprocessamento, troca e limpeza) fica em
// domain/profile/avatar.ts.
export async function uploadAvatar(
  formData: FormData,
): Promise<AvatarFormState> {
  const auth = await avatarUser();
  if ("error" in auth) return { error: auth.error };
  const photo = formData.get("photo");
  // Confere o tamanho antes de ler o arquivo para a memória.
  if (photo instanceof File && photo.size > AVATAR_MAX_INPUT_BYTES) {
    return {
      error: {
        code: "FILE_TOO_LARGE",
        message: "A foto é grande demais. Escolha outra.",
      },
    };
  }
  const file =
    photo instanceof File
      ? { bytes: new Uint8Array(await photo.arrayBuffer()) }
      : null;
  const result = await guardRestriction(auth.user, () =>
    withUser(auth.user.claims, (tx) =>
      changeAvatar(
        {
          profiles: createProfileRepository(tx),
          avatars: createAvatarStorage(),
          processor: createAvatarProcessor(),
        },
        auth.user,
        file,
      ),
    ),
  );
  if (!result.ok) return { error: result.error };
  revalidatePath("/", "layout");
  return { avatarUrl: result.value.avatarUrl };
}

export async function removeOwnAvatar(): Promise<AvatarFormState> {
  const auth = await avatarUser();
  if ("error" in auth) return { error: auth.error };
  const result = await guardRestriction(auth.user, () =>
    withUser(auth.user.claims, (tx) =>
      removeAvatar(
        {
          profiles: createProfileRepository(tx),
          avatars: createAvatarStorage(),
        },
        auth.user,
      ),
    ),
  );
  if (!result.ok) return { error: result.error };
  revalidatePath("/", "layout");
  return { avatarUrl: null };
}
