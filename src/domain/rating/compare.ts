import { compareRatingInputSchema } from "@/contracts/rating";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { ComparisonDeps, ComparisonTitle } from "./comparison-ports";
import {
  type ComparisonItem,
  MIN_DISTINCT_RATINGS,
  MIN_RATED,
  nextStep,
  remainingRange,
  sameItem,
} from "./comparison-search";

export type CompareErrorCode =
  | "INVALID_INPUT"
  | "TITLE_NOT_FOUND"
  | "EPISODE_NOT_FOUND"
  | "NOT_RATABLE"
  | "NOT_WATCHED";

export type ComparisonStep =
  | {
      status: "ask";
      round: number;
      subject: ComparisonItem & ComparisonTitle;
      other: ComparisonItem & ComparisonTitle;
    }
  // Sugestão: nada é gravado em `ratings` até a pessoa confirmar (setRating).
  | { status: "done"; halfStars: number }
  | { status: "inconclusive" }
  | {
      status: "insufficient";
      rated: number;
      distinct: number;
      minRated: number;
      minDistinct: number;
    };

// Grava a resposta recebida (se houver) e devolve o próximo passo. O estado da
// sessão vem sempre do banco, nunca de quem chama.
export async function compareRating(
  deps: ComparisonDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<ComparisonStep, CompareErrorCode>> {
  const parsed = compareRatingInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const { item, sessionId, answer } = parsed.data;

  let subject: ComparisonItem;
  // Série do episódio avaliado, para oferecer primeiro os episódios dela.
  let seriesId: string | null = null;
  if ("episodeId" in item) {
    const episode = await deps.library.findEpisode(item.episodeId);
    if (!episode) return fail("EPISODE_NOT_FOUND", "Episódio não encontrado.");
    if (!(await deps.library.hasEpisodeProgress(user.id, item.episodeId))) {
      return fail("NOT_WATCHED", "Marque o episódio como assistido para dar nota.");
    }
    subject = { titleId: episode.titleId, episodeId: item.episodeId };
    seriesId = episode.titleId;
  } else {
    const mediaType = await deps.library.findTitleMediaType(item.titleId);
    if (!mediaType) return fail("TITLE_NOT_FOUND", "Título não encontrado.");
    if (mediaType !== "movie") {
      return fail("NOT_RATABLE", "Séries e temporadas não recebem nota; avalie os episódios.");
    }
    if (!(await deps.library.hasMovieEvent(user.id, item.titleId))) {
      return fail("NOT_WATCHED", "Marque o filme como assistido para dar nota.");
    }
    subject = { titleId: item.titleId, episodeId: null };
  }

  const rated = (
    await deps.comparisons.listRated(
      user.id,
      subject.episodeId ? "episode" : "movie",
    )
  ).filter((r) => !sameItem(r, subject));
  const distinct = new Set(rated.map((r) => r.halfStars)).size;
  if (rated.length < MIN_RATED || distinct < MIN_DISTINCT_RATINGS) {
    return ok({
      status: "insufficient",
      rated: rated.length,
      distinct,
      minRated: MIN_RATED,
      minDistinct: MIN_DISTINCT_RATINGS,
    });
  }
  const candidates = rated.map((r) => ({
    ...r,
    preferred: r.titleId === seriesId,
  }));

  const answers = await deps.comparisons.listSession(user.id, sessionId, subject);
  let step = nextStep(candidates, answers);

  if (answer && step.status === "ask") {
    const other = rated.find((r) =>
      "episodeId" in answer.other
        ? r.episodeId === answer.other.episodeId
        : r.episodeId === null && r.titleId === answer.other.titleId,
    );
    if (!other) return fail("INVALID_INPUT", "Dados inválidos.");
    // Repetir a mesma resposta (duplo toque) não grava nem conta de novo.
    if (!answers.some((a) => sameItem(a, other))) {
      // Só vale item que ainda podia ser perguntado, para uma resposta
      // atrasada não contradizer as anteriores.
      const { low, high } = remainingRange(answers);
      if (other.halfStars < low || other.halfStars > high) {
        return fail("INVALID_INPUT", "Dados inválidos.");
      }
      const entry = {
        titleId: other.titleId,
        episodeId: other.episodeId,
        otherHalfStars: other.halfStars,
        answer: answer.choice,
      };
      // Falso quando a sessão já foi usada para avaliar outro item.
      if (!(await deps.comparisons.record(user.id, sessionId, subject, entry))) {
        return fail("INVALID_INPUT", "Dados inválidos.");
      }
      step = nextStep(candidates, [...answers, entry]);
    }
  }

  if (step.status !== "ask") return ok(step);
  const { titleId, episodeId } = step.other;
  return ok({
    status: "ask",
    round: step.round,
    subject: {
      ...subject,
      ...(await deps.comparisons.describe(subject)),
    },
    other: {
      titleId,
      episodeId,
      ...(await deps.comparisons.describe({ titleId, episodeId })),
    },
  });
}
