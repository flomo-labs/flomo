"use server";

import type { AppVersionState } from "@/contracts/app-version";
import {
  getAppVersionState,
  markAppVersionSeen,
  type AppVersionErrorCode,
} from "@/domain/app-version/app-version";
import { fail, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createAppVersionSeenRepository } from "@/infra/db/app-version-seen-repository";
import { getCurrentUser } from "../_auth/session";
import { currentAppVersion } from "./current-version";

// Camada fina (ADR-004): resolve o usuário, chama o caso de uso dentro do
// `withUser` (RLS) e devolve o resultado. A regra fica em
// domain/app-version/app-version.ts. Cada ação confere o login por conta
// própria: Server Actions aceitam POST direto. Visitante não tem registro:
// recebe UNAUTHENTICATED e nada é lido nem gravado. Nenhuma ação recebe a
// versão do cliente: a versão gravada é sempre a do servidor.

type AppVersionActionResult<T> = Result<
  T,
  AppVersionErrorCode | "UNAUTHENTICATED"
>;

const SESSION_EXPIRED = "Sua sessão expirou. Entre de novo.";

// Versão atual e última vista da conta, numa chamada só, para o front decidir
// se abre o diálogo "O que há de novo" (`hasNewerVersion`).
export async function loadAppVersionState(): Promise<
  AppVersionActionResult<AppVersionState>
> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", SESSION_EXPIRED);
  return withUser(user.claims, (tx) =>
    getAppVersionState(
      { appVersions: createAppVersionSeenRepository(tx) },
      { id: user.id },
      currentAppVersion(),
    ),
  );
}

// Chamada ao fechar o diálogo (botão, "x", Esc ou fundo).
export async function markCurrentVersionSeen(): Promise<
  AppVersionActionResult<{ version: string }>
> {
  const user = await getCurrentUser();
  if (!user) return fail("UNAUTHENTICATED", SESSION_EXPIRED);
  return withUser(user.claims, (tx) =>
    markAppVersionSeen(
      { appVersions: createAppVersionSeenRepository(tx) },
      { id: user.id },
      currentAppVersion(),
    ),
  );
}
