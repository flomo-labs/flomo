import type { NextRequest } from "next/server";
import { getOwnProfile } from "@/app/_profile/queries";
import { loadYearRecap } from "@/app/_recap/queries";
import {
  imageError,
  imageFailure,
  imageRequester,
  imageResponse,
} from "@/app/_story/image-request";
import { renderRewatchCard } from "@/app/_story/render-rewatch-card";
import { rewatchCardInputSchema } from "@/contracts/rewatch-card";
import { recapSeasonYear } from "@/domain/recap/season";
import { todayInSaoPaulo } from "@/domain/stats/window";

// Imagem de compartilhar do Rewatch (#1023), sempre com os dados de quem está
// logado e só na temporada. Parâmetros: `medalha` (`original`, padrão, ou
// `uma-cor`) e `nome=0` para esconder nome e foto.
export async function GET(request: NextRequest) {
  const { user, refused } = await imageRequester();
  if (refused) return refused;

  const params = request.nextUrl.searchParams;
  const input = rewatchCardInputSchema.safeParse({
    medal: params.get("medalha") ?? "original",
    showName: params.get("nome") !== "0",
  });
  if (!input.success) {
    return imageError("INVALID_INPUT", "Pedido inválido.", 400);
  }
  const year = recapSeasonYear(todayInSaoPaulo(new Date()));
  if (year === null) {
    return imageError("NOT_FOUND", "O Rewatch não está no ar.", 404);
  }

  try {
    const [recap, profile] = await Promise.all([
      loadYearRecap(user, year),
      input.data.showName ? getOwnProfile(user) : null,
    ]);
    if (!recap) throw new Error("Resumo do ano indisponível.");
    if (!recap.profile) {
      return imageError("NOT_FOUND", "Ainda não há perfil neste ano.", 404);
    }
    const png = await renderRewatchCard({
      recap,
      id: recap.profile.id,
      medal: input.data.medal,
      owner: profile,
    });
    return imageResponse(png, "flomo-rewatch.png");
  } catch (cause) {
    return imageFailure("Falha ao gerar a imagem do Rewatch:", cause);
  }
}
