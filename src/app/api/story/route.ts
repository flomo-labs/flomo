import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/app/_auth/session";
import { featureEnabled } from "@/app/_early-access/feature";
import { loadMyRestriction } from "@/app/_moderation/queries";
import { renderStory } from "@/app/_story/render-story";
import { getStoryCard } from "@/domain/story/get-story-card";
import { withUser } from "@/infra/db/client";
import { createStoryRepository } from "@/infra/db/story-repository";
import { createRateLimiter } from "@/lib/rate-limit";

// Imagem do story de um filme ou episódio assistido (#956), sempre com os dados
// de quem está logado. Parâmetros: `titulo` (filme) ou `episodio`, `modelo`
// (`holofote`, padrão, ou `tela-cheia`), `nota=0` e `data=0` para esconder.
// Nunca vai para cache compartilhado.
const STORY_FEATURE_KEY = "compartilhar-story";

// Gerar a imagem custa processamento; freio por usuário, na memória da
// instância (parcial).
const checkRate = createRateLimiter({
  limit: 30,
  windowMs: 60_000,
  maxKeys: 5000,
});

const NO_STORE = { "cache-control": "private, no-store" };

function error(code: string, message: string, status: number, headers = {}) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { ...NO_STORE, ...headers } },
  );
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return error("UNAUTHENTICATED", "Entre para compartilhar.", 401);
  if (!(await featureEnabled(STORY_FEATURE_KEY))) {
    return error("NOT_FOUND", "Não encontrado.", 404);
  }
  if ((await loadMyRestriction(user))?.kind === "banned") {
    return error("FORBIDDEN", "Conta sem acesso a esta ação.", 403);
  }
  const rate = checkRate(user.id, Date.now());
  if (!rate.allowed) {
    return error(
      "RATE_LIMITED",
      "Muitas requisições. Tente de novo em instantes.",
      429,
      { "retry-after": String(rate.retryAfterSeconds) },
    );
  }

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
      return error(code, message, code === "INVALID_INPUT" ? 400 : 404);
    }
    // Fora da transação: baixar as imagens e desenhar não segura a conexão.
    const png = await renderStory(result.value);
    return new Response(png, {
      headers: {
        ...NO_STORE,
        "content-type": "image/png",
        "content-disposition": 'inline; filename="flomo-story.png"',
      },
    });
  } catch (cause) {
    console.error("Falha ao gerar a imagem do story:", cause);
    return error(
      "UNAVAILABLE",
      "Não foi possível gerar a imagem agora. Tente de novo.",
      503,
    );
  }
}
