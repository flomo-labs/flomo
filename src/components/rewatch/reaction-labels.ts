import { getTranslations } from "next-intl/server";
import { REACTIONS, type Reaction } from "@/contracts/reaction";

// Nome de cada reação ("Chocado"), os mesmos textos da tela de reagir.
export async function reactionLabels() {
  const t = await getTranslations("Reactions");
  return Object.fromEntries(
    REACTIONS.map((r) => [r, t(`reaction.${r}`)]),
  ) as Record<Reaction, string>;
}
