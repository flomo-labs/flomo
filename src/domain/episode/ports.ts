import type { MediaType } from "../catalog/types";
import type { RatingRepository } from "../rating/ports";
import type { SeriesRound, WatchRecord } from "../library/ports";

// Porta da leitura de um episódio (#560), implementada em infra/ (ADR-001).
// Só leitura; sem login só o catálogo e a média são lidos.

// Episódio vizinho na navegação (anterior ou seguinte).
export type EpisodeNeighbor = {
  id: string;
  seasonNumber: number;
  episodeNumber: number;
  name: string | null;
};

export type EpisodeDetail = {
  id: string;
  seasonNumber: number;
  episodeNumber: number;
  name: string | null;
  // Sinopse como está no catálogo (sem o fallback de idioma, que não vale
  // para episódios).
  overview: string | null;
  // AAAA-MM-DD.
  airDate: string | null;
  // Minutos; nulo quando o catálogo não informa.
  runtime: number | null;
  // Caminho da imagem do episódio no CDN do TMDB (tamanho w780 na tela).
  stillPath: string | null;
  title: {
    id: string;
    mediaType: MediaType;
    title: string;
    posterPath: string | null;
  };
  previous: EpisodeNeighbor | null;
  next: EpisodeNeighbor | null;
};

// O que o usuário tem deste episódio.
export type EpisodeUserState = {
  watched: boolean;
  // Registros do histórico, do mais recente para o mais antigo.
  records: (WatchRecord & { eventId: string })[];
  // Rodadas da série (#91), da mais antiga à atual; vazio sem rodada.
  rounds: SeriesRound[];
  // Nota própria em meias estrelas (1 a 10), ou nulo.
  halfStars: number | null;
};

export interface EpisodeRepository {
  // Dados do catálogo, com o título no idioma `locale` (cai no original) e os
  // vizinhos. Nulo quando o episódio não existe.
  findDetail(episodeId: string, locale: string): Promise<EpisodeDetail | null>;
  // Histórico e nota do usuário no episódio (roda no `withUser`).
  getUserState(userId: string, episodeId: string): Promise<EpisodeUserState>;
}

export type EpisodeDeps = {
  episodes: EpisodeRepository;
  ratings: Pick<RatingRepository, "summarizeEpisodes">;
};
