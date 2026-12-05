// Porta da última versão vista por conta, implementada em infra/ (ADR-001).
// Dentro do `withUser`, o RLS só deixa ler e gravar a linha do próprio usuário.
export interface AppVersionSeenRepository {
  // `null` se a conta ainda não tem registro.
  get(userId: string): Promise<string | null>;

  // Grava a versão como vista. O banco nunca deixa o registro voltar para uma
  // versão menor; repetir a mesma versão não dá erro.
  markSeen(userId: string, version: string): Promise<void>;

  // Cria o registro só se a conta não tem um; nunca altera um existente.
  initialize(userId: string, version: string): Promise<void>;
}

export type AppVersionDeps = { appVersions: AppVersionSeenRepository };
