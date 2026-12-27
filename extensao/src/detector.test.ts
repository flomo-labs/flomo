import { describe, expect, it } from "vitest";
import {
  EMPTY_STATE,
  observe,
  parseEpisode,
  type Reading,
  type State,
} from "./detector";

const reading = (over: Partial<Reading> = {}): Reading => ({
  path: "/detail/abc",
  title: "The Boys",
  episodeInfo: "T2 Ep.1 O grande passeio",
  duration: 3600,
  time: 10,
  ...over,
});

const hidden = (over: Partial<Reading>) =>
  reading({ title: null, episodeInfo: null, ...over });

const play = (...readings: Reading[]): State =>
  readings.reduce(observe, EMPTY_STATE);

describe("parseEpisode", () => {
  it.each([
    ["T2 Ep.1 Nome", 2, 1],
    ["T1 Ep.4 Episódio 4: o retorno", 1, 4],
    ["Season 3, Ep. 12", 3, 12],
    ["S1 E2", 1, 2],
  ])("lê %s", (text, season, episode) => {
    expect(parseEpisode(text)).toEqual({ season, episode });
  });

  it("não inventa números", () => {
    expect(parseEpisode("Episódio especial")).toBeNull();
  });
});

describe("observe", () => {
  it("ignora vídeo sem título no player e vídeo curto", () => {
    expect(play(hidden({ time: 30 })).current).toBeNull();
    expect(play(reading({ duration: 90 })).current).toBeNull();
  });

  it("reconhece filme e série", () => {
    expect(play(reading({ episodeInfo: null })).current?.mediaType).toBe(
      "movie",
    );
    expect(play(reading()).current).toMatchObject({
      mediaType: "tv",
      season: 2,
      episode: 1,
      suggested: false,
    });
  });

  it("mantém o título e segue o tempo com os controles escondidos", () => {
    const { current } = play(reading(), hidden({ time: 900 }));
    expect(current).toMatchObject({ title: "The Boys", time: 900 });
  });

  it("sugere o episódio seguinte na troca automática", () => {
    const state = play(
      reading(),
      hidden({ time: 3500 }),
      hidden({ time: 5, duration: 3300 }),
    );
    expect(state.current).toMatchObject({ episode: 2, suggested: true });
    expect(state.previous).toMatchObject({ episode: 1, time: 3500 });
  });

  it("sugere o seguinte quando o tempo volta com a mesma duração", () => {
    const state = play(
      reading(),
      hidden({ time: 3500 }),
      hidden({ time: 5 }),
    );
    expect(state.current).toMatchObject({ episode: 2, suggested: true });
  });

  it("não troca de episódio com um anúncio no meio", () => {
    const state = play(
      reading(),
      hidden({ time: 900 }),
      hidden({ time: 5, duration: 200 }),
    );
    expect(state.current).toMatchObject({ episode: 1, time: 900 });
  });

  it("troca a sugestão pelo que o player mostrar", () => {
    const state = play(
      reading(),
      hidden({ time: 3500 }),
      hidden({ time: 5, duration: 3300 }),
      reading({ episodeInfo: "T3 Ep.1 Volta", duration: 3300, time: 60 }),
    );
    expect(state.current).toMatchObject({
      season: 3,
      episode: 1,
      suggested: false,
    });
    expect(state.previous).toMatchObject({ season: 2, episode: 1 });
  });

  it("não vira filme quando o texto do episódio demora", () => {
    const { current } = play(reading(), reading({ episodeInfo: null }));
    expect(current).toMatchObject({ mediaType: "tv", episode: 1 });
  });

  it("guarda o filme terminado sem sugerir outro", () => {
    const state = play(
      reading({ episodeInfo: null, time: 3500 }),
      hidden({ time: 5, duration: 2000 }),
    );
    expect(state.current).toBeNull();
    expect(state.previous?.mediaType).toBe("movie");
  });

  it("não mexe no que foi visto quando outro endereço toca sem título", () => {
    const before = play(reading({ time: 3500 }));
    expect(observe(before, hidden({ path: "/", time: 5 }))).toBe(before);
  });
});
