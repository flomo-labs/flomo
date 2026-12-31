import "server-only";
import { cache } from "react";
import {
  DISCOVER_LIST_IDS,
  type DiscoverListId,
  type DiscoverPreferences,
} from "@/contracts/discover-preferences";
import { defaultDiscoverPreferences } from "@/domain/catalog/discover-preferences";
import { getCurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";
import { loadDiscoverPreferences } from "./discover-preferences-actions";

const FRIEND_LISTS: readonly DiscoverListId[] = [
  "friends_watched",
  "friends_trending",
  "friends_rated",
];

// O que o Descobrir precisa para montar e personalizar as listas (#113), lido
// uma vez por requisição. `customizable` é `null` para visitante e quando a
// preferência não pôde ser lida, para não gravar por cima do que está salvo.
export const getDiscoverView = cache(
  async (): Promise<{
    preferences: DiscoverPreferences;
    customizable: DiscoverListId[] | null;
  }> => {
    const user = await getCurrentUser();
    if (!user) {
      return { preferences: defaultDiscoverPreferences(), customizable: null };
    }
    const friends = await featureEnabled("atividade-amigos");
    try {
      const preferences = await loadDiscoverPreferences();
      return {
        preferences,
        customizable: DISCOVER_LIST_IDS.filter(
          (id) => friends || !FRIEND_LISTS.includes(id),
        ),
      };
    } catch (error) {
      console.error("Falha ao ler a preferência do Descobrir:", error);
      return { preferences: defaultDiscoverPreferences(), customizable: null };
    }
  },
);
