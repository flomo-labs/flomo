// Pessoa silenciada por quem pergunta: a lista mostra só nome, handle e foto.
export type MutedPerson = {
  profileId: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
  mutedAt: Date;
};

// Porta dos silenciados, implementada em infra/ (ADR-001). Dentro do
// `withUser`, o RLS só deixa enxergar e mexer nas linhas de quem silenciou.
export interface MuteRepository {
  // Se já existe, não faz nada. `not_found` se a pessoa não existe.
  insert(muterId: string, mutedId: string): Promise<"ok" | "not_found">;

  // Não falha se não há.
  delete(muterId: string, mutedId: string): Promise<void>;

  exists(muterId: string, mutedId: string): Promise<boolean>;

  // Quem o usuário logado silenciou, do mais recente para o mais antigo.
  list(muterId: string): Promise<MutedPerson[]>;
}

export type MuteDeps = { mutes: MuteRepository };
