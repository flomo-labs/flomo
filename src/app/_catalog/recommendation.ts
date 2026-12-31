import "server-only";
import {
  recommendFromHistory,
  type Recommendation,
} from "@/domain/library/recommend-from-history";
import { withUser } from "@/infra/db/client";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { getCurrentUser } from "../_auth/session";
import { catalogDeps } from "./gateway";

// "Porque você assistiu X" (#1200): só para quem entrou. Com erro, a lista some.
export async function getRecommendation(): Promise<Recommendation | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  try {
    return await recommendFromHistory(
      {
        catalog: catalogDeps(),
        inLibrary: (run) =>
          withUser(user.claims, (tx) =>
            run({ library: createLibraryRepository(tx) }),
          ),
      },
      { id: user.id },
    );
  } catch (error) {
    console.error("Falha ao montar as recomendações:", error);
    return null;
  }
}
