import "server-only";
import { getTranslations } from "next-intl/server";
import {
  HANDLE_MAX_LENGTH,
  HANDLE_MIN_LENGTH,
  SOCIAL_NETWORKS,
} from "@/contracts/profile";

// Textos dos formulários do perfil (namespace ProfileEdit), montados no
// servidor e passados aos formulários, que são de cliente. Os com valor da
// hora (`{handle}`, `{count}`) vão crus e o formulário troca o valor.

export type HandleFormLabels = {
  label: string;
  // Ajuda de uma linha acima do campo (só em Configurações); `{handle}` vai
  // cru e o formulário troca pelo valor digitado.
  help?: string;
  hint: string;
  submit: string;
  saving: string;
  saved: string;
};

export async function handleFormLabels(
  submit: "save" | "continue" | "changeHandle",
): Promise<HandleFormLabels> {
  const t = await getTranslations("ProfileEdit");
  const settings = submit === "changeHandle";
  return {
    label: settings ? t("handleTitle") : t("handle"),
    help: settings ? (t.raw("handleHelp") as string) : undefined,
    hint: t("handleHint", { min: HANDLE_MIN_LENGTH, max: HANDLE_MAX_LENGTH }),
    submit: t(submit),
    saving: t("saving"),
    saved: t.raw("handleSaved") as string,
  };
}

export type ProfileFormLabels = {
  displayName: string;
  displayNameHint: string;
  previewTitle: string;
  bio: string;
  bioCounter: string;
  socialTitle: string;
  socialHelp: string;
  socialPlaceholder: string;
  // Nome de cada rede, na ordem de `SOCIAL_NETWORKS`.
  socialNetworks: { key: string; label: string }[];
  private: string;
  privateHint: string;
  submit: string;
  saving: string;
  saved: string;
};

export async function profileFormLabels(): Promise<ProfileFormLabels> {
  const t = await getTranslations("ProfileEdit");
  return {
    displayName: t("displayName"),
    displayNameHint: t("displayNameHint"),
    previewTitle: t("previewTitle"),
    bio: t("bio"),
    bioCounter: t.raw("bioCounter") as string,
    socialTitle: t("socialTitle"),
    socialHelp: t("socialHelp"),
    socialPlaceholder: t("socialPlaceholder"),
    socialNetworks: SOCIAL_NETWORKS.map((n) => ({
      key: n.key,
      label: n.label,
    })),
    private: t("private"),
    privateHint: t("privateHint"),
    submit: t("saveProfile"),
    saving: t("saving"),
    saved: t("saved"),
  };
}

export type AvatarEditorLabels = {
  title: string;
  help: string;
  choose: string;
  change: string;
  remove: string;
  saved: string;
  removed: string;
  failed: string;
  crop: {
    title: string;
    description: string;
    zoom: string;
    confirm: string;
    cancel: string;
    loadFailed: string;
  };
};

export async function avatarEditorLabels(): Promise<AvatarEditorLabels> {
  const t = await getTranslations("ProfileEdit");
  return {
    title: t("avatarTitle"),
    help: t("avatarHelp"),
    choose: t("avatarChoose"),
    change: t("avatarChange"),
    remove: t("avatarRemove"),
    saved: t("avatarSaved"),
    removed: t("avatarRemoved"),
    failed: t("avatarFailed"),
    crop: {
      title: t("avatarCropTitle"),
      description: t("avatarCropDescription"),
      zoom: t("avatarZoom"),
      confirm: t("avatarConfirm"),
      cancel: t("avatarCancel"),
      loadFailed: t("avatarLoadFailed"),
    },
  };
}
