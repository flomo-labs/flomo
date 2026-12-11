import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/app/_auth/session";
import { getOwnProfile } from "@/app/_profile/queries";
import { isProvisionalHandle } from "@/contracts/profile";
import { loadActivityPrivacy } from "@/app/_privacy/queries";

// Quem entrou mas ainda não escolheu o nome de usuário, ou não informou a data
// de nascimento, vê o convite no Seguintes (os dois passos ficam em /cadastro).
export async function HandleReminder() {
  const user = await getCurrentUser();
  if (!user) return null;
  // Se o perfil não puder ser lido, melhor não mostrar o convite do que
  // mostrá-lo a quem já escolheu o nome.
  let missing: "handle" | "birthDate" | null;
  try {
    const profile = await getOwnProfile(user);
    if (!profile || isProvisionalHandle(profile.handle)) {
      missing = "handle";
    } else {
      missing =
        (await loadActivityPrivacy(user)).birthDate === null
          ? "birthDate"
          : null;
    }
  } catch (error) {
    console.error("Falha ao ler o perfil no convite do cadastro:", error);
    return null;
  }
  if (missing === null) return null;
  const t = await getTranslations("Following");
  return (
    <Link
      href="/cadastro"
      className="rounded-field border border-border p-3 text-sm underline-offset-4 hover:underline"
    >
      {missing === "handle" ? t("chooseHandle") : t("birthDateReminder")}
    </Link>
  );
}
