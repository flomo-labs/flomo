// Portas dos tokens da extensão de navegador (#225). O repositório roda
// dentro do `withUser`, e só o hash do token chega ao banco.

export type ExtensionToken = {
  id: string;
  name: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
};

export type ExtensionTokenRepository = {
  list(userId: string): Promise<ExtensionToken[]>;
  create(userId: string, name: string, tokenHash: string): Promise<string>;
  // `false` quando o token não existe, é de outra conta ou já foi revogado.
  revoke(userId: string, tokenId: string, now: Date): Promise<boolean>;
};

export type ExtensionTokenFactory = () => { token: string; hash: string };
