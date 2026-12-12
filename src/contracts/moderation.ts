import { z } from "zod";

// Permissões de moderação (#671). Cada moderador tem as suas, sem exclusão
// entre elas; `admin` vale como todas. Permissão nova entra só aqui: o banco
// confere apenas o formato da chave (`moderator_permissions`), então não pede
// migration. Cada permissão, o que libera e quem a usa:
export const MODERATOR_PERMISSIONS = [
  // Fila de denúncias e ações sobre o conteúdo denunciado (#797, #798).
  "reports",
  // Curadoria da qualidade do conteúdo, como casamentos da importação (#663).
  "curation",
  // Advertir, suspender e banir (#801): a mais pesada, por isso à parte.
  "sanctions",
] as const;

export type ModeratorPermission = (typeof MODERATOR_PERMISSIONS)[number];

export const moderatorPermissionSchema = z.enum(MODERATOR_PERMISSIONS);

export const grantPermissionInputSchema = z.object({
  userId: z.uuid(),
  permission: moderatorPermissionSchema,
});

export type GrantPermissionInput = z.infer<typeof grantPermissionInputSchema>;
