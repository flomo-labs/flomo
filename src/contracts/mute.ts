import { z } from "zod";

// Entradas dos casos de uso de silenciar (#800). `profileId` é a pessoa que se
// quer silenciar (ou deixar de silenciar).
export const muteInputSchema = z.object({ profileId: z.uuid() });

export const unmuteInputSchema = z.object({ profileId: z.uuid() });
