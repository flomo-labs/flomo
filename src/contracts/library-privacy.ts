import { z } from "zod";

// Privacidade da biblioteca no perfil (#759, #760, épica #758). `null` num
// interruptor = padrão: a biblioteca abre a partir dos 18 anos (fechada para
// menores e para quem não informou a data); as notas começam desligadas.
export const LIBRARY_SHARE_KEYS = ["open", "ratings"] as const;
export type LibraryShareKey = (typeof LIBRARY_SHARE_KEYS)[number];

export type LibraryPrivacy = Record<LibraryShareKey, boolean | null>;
export type EffectiveLibrarySharing = Record<LibraryShareKey, boolean>;

// Um interruptor por vez, salvo na hora em que a pessoa o muda.
export const setLibraryShareInputSchema = z.object({
  key: z.enum(LIBRARY_SHARE_KEYS),
  value: z.boolean(),
});
export type SetLibraryShareInput = z.input<typeof setLibraryShareInputSchema>;
