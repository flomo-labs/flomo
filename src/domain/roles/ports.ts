import type { ProfileSummary } from "../early-access/ports";

// Cargos de quem administra ou modera (#671). Um por pessoa; `admin` é
// concedido só por SQL, `moderator` por quem é `admin` (ver docs/regras-de-negocio.md).
export type StaffRole = "admin" | "moderator";

export type Moderator = {
  userId: string;
  profile: ProfileSummary | null;
  createdAt: Date;
};

// Porta dos cargos, implementada em infra/ (ADR-001). A decisão final é sempre
// do banco (RLS e funções); os casos de uso conferem o cargo antes só para dar
// uma resposta clara.
export interface RoleRepository {
  isAdmin(): Promise<boolean>;
  isModerator(): Promise<boolean>;
  // Lista só para `admin` (a policy esconde dos demais).
  listModerators(): Promise<Moderator[]>;
  // `not_found`: nome de usuário inexistente ou pessoa com outro cargo.
  // `self`: ninguém muda o próprio cargo.
  assignModerator(handle: string): Promise<"ok" | "not_found" | "self">;
  removeModerator(userId: string): Promise<"ok" | "not_found" | "self">;
}

export type RolesDeps = { roles: RoleRepository };
