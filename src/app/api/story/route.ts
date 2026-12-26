import type { NextRequest } from "next/server";
import {
  imageError,
  imageFailure,
  imageRequester,
  imageResponse,
} from "@/app/_story/image-request";
import { renderStory } from "@/app/_story/render-story";
import { getStoryCard } from "@/domain/story/get-story-card";
import { withUser } from "@/infra/db/client";
import { createStoryRepository } from "@/infra/db/story-repository";

// Imagem do story de um filme ou episódio assistido (#956), sempre com os dados
// de quem está logado. Parâmetros: `titulo` (filme) ou `episodio`, `modelo`
// (`holofote`, padrão, ou `tela-cheia`), `nota=0` e `data=0` para esconder.
// Nunca vai para cache compartilhado.
export async function GET(request: NextRequest) {
  const { user, refused } = await imageRequester();
  if (refused) return refused;

  const params = request.nextUrl.searchParams;
  try {
    const result = await withUser(user.claims, (tx) =>
      getStoryCard(
        { story: createStoryRepository(tx), now: () => new Date() },
        { id: user.id },
        {
          titleId: params.get("titulo") ?? undefined,
          episodeId: params.get("episodio") ?? undefined,
          model: params.get("modelo") ?? "holofote",
          showRating: params.get("nota") !== "0",
          showDate: params.get("data") !== "0",
        },
      ),
    );
    if (!result.ok) {
      const { code, message } = result.error;
      return imageError(code, message, code === "INVALID_INPUT" ? 400 : 404);
    }
    // Fora da transação: baixar as imagens e desenhar não segura a conexão.
    const png = await renderStory(result.value);
    return imageResponse(png, "flomo-story.png");
  } catch (cause) {
    return imageFailure("Falha ao gerar a imagem do story:", cause);
  }
}
