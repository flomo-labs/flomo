// O que está tocando, a partir do que o player mostra (#226). Sem DOM nem
// `chrome`: o script de conteúdo lê a página e passa as leituras para cá.

export type Reading = {
  // Endereço sem a busca: a troca automática de episódio não muda o endereço.
  path: string;
  // Só os textos do próprio player. Somem junto com os controles.
  title: string | null;
  episodeInfo: string | null;
  duration: number;
  time: number;
};

export type Video = {
  mediaType: "movie" | "tv";
  title: string;
  // Faltam quando o player mostra o episódio num formato desconhecido.
  season?: number;
  episode?: number;
  duration: number;
  time: number;
  // Episódio seguinte deduzido da troca automática, sem o player confirmar.
  suggested: boolean;
};

export type State = {
  path: string;
  current: Video | null;
  // O vídeo anterior, assistido até perto do fim, para ainda poder marcar.
  previous: Video | null;
};

export const EMPTY_STATE: State = { path: "", current: null, previous: null };

// Vídeos mais curtos são prévias, aberturas e anúncios.
export const MIN_DURATION = 180;
export const FINISHED = 0.8;
// O player arredonda a duração de formas diferentes entre leituras.
const SAME_DURATION = 2;

const EPISODE =
  /\b(?:T|S|Temporada|Season)\s*(\d+)\D{0,4}?(?:Ep|E|Epis[oó]dio|Episode)\.?\s*(\d+)/i;

export function parseEpisode(
  text: string,
): { season: number; episode: number } | null {
  const found = EPISODE.exec(text);
  return found
    ? { season: Number(found[1]), episode: Number(found[2]) }
    : null;
}

export const progress = (video: Video) => video.time / video.duration;

export const videoKey = (video: Video) =>
  [video.mediaType, video.title, video.season, video.episode].join("|");

function fromTitle(state: State, reading: Reading, title: string): State {
  const { path, duration, time, episodeInfo } = reading;
  const before = state.current;
  // O título pode aparecer antes do texto do episódio: a mesma série no mesmo
  // vídeo não vira filme.
  const sameVideo =
    before?.title === title &&
    Math.abs(before.duration - duration) <= SAME_DURATION;
  const current: Video =
    !episodeInfo && sameVideo && before.mediaType === "tv"
      ? { ...before, duration, time }
      : {
          mediaType: episodeInfo ? "tv" : "movie",
          title,
          ...(episodeInfo ? parseEpisode(episodeInfo) : null),
          duration,
          time,
          suggested: false,
        };
  const replaced =
    before &&
    videoKey(before) !== videoKey(current) &&
    progress(before) >= FINISHED;
  return { path, current, previous: replaced ? before : state.previous };
}

export function observe(state: State, reading: Reading): State {
  if (!(reading.duration >= MIN_DURATION)) return state;
  if (reading.title) return fromTitle(state, reading, reading.title);

  // Sem título: só interessa o que acontece com o vídeo já reconhecido.
  const { current } = state;
  if (!current || reading.path !== state.path) return state;
  const sameDuration =
    Math.abs(current.duration - reading.duration) <= SAME_DURATION;
  const restarted = reading.time < 120 && progress(current) >= FINISHED;
  if (sameDuration && !restarted) {
    return { ...state, current: { ...current, time: reading.time } };
  }
  // Outro vídeo antes do fim do anterior pode ser anúncio ou prévia.
  if (progress(current) < FINISHED) return state;
  const next: Video | null =
    current.mediaType === "tv" && current.episode !== undefined
      ? {
          ...current,
          episode: current.episode + 1,
          duration: reading.duration,
          time: reading.time,
          suggested: true,
        }
      : null;
  return { path: state.path, current: next, previous: current };
}
