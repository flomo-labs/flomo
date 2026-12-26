import { getCast } from "@/app/_catalog/gateway";
import type { YearRecap } from "@/domain/recap/get-year-recap";

// Elenco do título do personagem do ano. Sem ele, os créditos do story saem só
// com o personagem, e o retrato, com as iniciais.
export async function characterCast(character: YearRecap["character"]) {
  if (!character) return [];
  const cast = await getCast({ titleId: character.title.titleId });
  return cast.ok ? cast.value : [];
}
