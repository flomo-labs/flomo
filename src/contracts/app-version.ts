import { z } from "zod";

// Versão do app (campo `version` do package.json, exposto como
// NEXT_PUBLIC_APP_VERSION em next.config.ts): `X.Y.Z`, com sufixo de
// pré-lançamento opcional. O mesmo formato vale no banco (CHECK da tabela
// `app_version_seen`, migration 0039): mudar um exige mudar o outro.
export const APP_VERSION_PATTERN =
  /^[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}(-[0-9A-Za-z.-]{1,30})?$/;

export const appVersionSchema = z.string().regex(APP_VERSION_PATTERN);

export function isAppVersion(value: unknown): value is string {
  return appVersionSchema.safeParse(value).success;
}

function numbersOf(version: string) {
  return version.split("-")[0].split(".").map(Number);
}

// Ordem das versões: primeiro os três números; com os mesmos números, a final
// vale mais que a de pré-lançamento (SemVer); entre duas de pré-lançamento com
// os mesmos números a ordem não é definida (0). Igual ao gatilho
// `app_version_seen_keep_newest` (migration 0040). Devolve <0, 0 ou >0.
export function compareAppVersions(a: string, b: string): number {
  const na = numbersOf(a);
  const nb = numbersOf(b);
  for (let i = 0; i < 3; i++) {
    if (na[i] !== nb[i]) return na[i] < nb[i] ? -1 : 1;
  }
  const aPre = a.includes("-");
  const bPre = b.includes("-");
  if (aPre === bPre) return 0;
  return aPre ? -1 : 1;
}

// Resposta única para o front decidir se abre o diálogo "O que há de novo"
// (#230): abrir quando `lastSeenVersion` existe e é menor que `currentVersion`
// (ver `hasNewerVersion`). `lastSeenVersion` nulo = a conta ainda não tem
// registro (conta anterior ao recurso, ou que não concluiu a configuração
// inicial).
export type AppVersionState = {
  currentVersion: string;
  lastSeenVersion: string | null;
};

export function hasNewerVersion(state: AppVersionState): boolean {
  return (
    state.lastSeenVersion !== null &&
    compareAppVersions(state.currentVersion, state.lastSeenVersion) > 0
  );
}
