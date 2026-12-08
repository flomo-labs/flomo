import { PosterBackdrop } from "@/components/auth/poster-backdrop";
import { loadWallPosters } from "../_landing/wall-posters";

// Fundo das telas de conta. Sem pôsteres (TMDB fora do ar), a tela fica sem.
export async function AuthBackdrop() {
  const posters = await loadWallPosters();
  return posters ? <PosterBackdrop posters={posters} /> : null;
}
