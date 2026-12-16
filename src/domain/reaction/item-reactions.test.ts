import { describe, expect, it } from "vitest";
import { markEpisodeWatched, markMovieWatched } from "../library/mark-watched";
import { type FakeEpisode, NOW, USER } from "../library/test-fakes";
import {
  addReaction,
  getMyReactions,
  getReactionCounts,
  removeReaction,
  removeVote,
  voteCharacter,
} from "./item-reactions";
import { createFakeReactions } from "./test-fakes";

const OTHER_USER = { id: "22222222-2222-4222-8222-222222222222" };
const SERIES = "aaaaaaaa-0000-4000-8000-000000000001";
const MOVIE = "aaaaaaaa-0000-4000-8000-000000000002";
const EP1: FakeEpisode = {
  id: "bbbbbbbb-0000-4000-8000-000000000101",
  titleId: SERIES,
  seasonNumber: 1,
  episodeNumber: 1,
  airDate: "2020-01-01",
};
const VOTE = { personId: "100", personName: "Ana Lima", character: "Clara" };

function setup() {
  const s = createFakeReactions({
    titles: { [SERIES]: "tv", [MOVIE]: "movie" },
    episodes: [EP1],
  });
  const libDeps = { library: s.library.deps.library, now: () => NOW };
  return {
    ...s,
    watchEpisode: (user = USER) =>
      markEpisodeWatched(libDeps, user, { episodeId: EP1.id }),
    watchMovie: (user = USER) =>
      markMovieWatched(libDeps, user, { titleId: MOVIE }),
  };
}

describe("addReaction", () => {
  it("exige episódio visto", async () => {
    const { deps } = setup();
    const r = await addReaction(deps, USER, {
      episodeId: EP1.id,
      reaction: "tenso",
    });
    expect(r).toMatchObject({ ok: false, error: { code: "NOT_WATCHED" } });
  });

  it("depois de visto, aceita várias reações e ignora repetida", async () => {
    const { deps, watchEpisode } = setup();
    await watchEpisode();
    for (const reaction of ["tenso", "chocado", "tenso"]) {
      expect(
        await addReaction(deps, USER, { episodeId: EP1.id, reaction }),
      ).toMatchObject({ ok: true });
    }
    const mine = await getMyReactions(deps, USER, { episodeId: EP1.id });
    expect(mine).toMatchObject({
      ok: true,
      value: { reactions: ["tenso", "chocado"] },
    });
  });

  it("filme: exige o filme visto; série e temporada não reagem", async () => {
    const { deps, watchMovie } = setup();
    expect(
      await addReaction(deps, USER, { titleId: MOVIE, reaction: "triste" }),
    ).toMatchObject({
      ok: false,
      error: { code: "NOT_WATCHED" },
    });
    await watchMovie();
    expect(
      await addReaction(deps, USER, { titleId: MOVIE, reaction: "triste" }),
    ).toMatchObject({ ok: true });
    expect(
      await addReaction(deps, USER, { titleId: SERIES, reaction: "triste" }),
    ).toMatchObject({
      ok: false,
      error: { code: "NOT_REACTABLE" },
    });
  });

  it("rejeita reação fora da lista e itens que não existem", async () => {
    const { deps } = setup();
    expect(
      await addReaction(deps, USER, { episodeId: EP1.id, reaction: "feliz" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    expect(
      await addReaction(deps, USER, {
        episodeId: "bbbbbbbb-0000-4000-8000-0000000009ff",
        reaction: "tenso",
      }),
    ).toMatchObject({ ok: false, error: { code: "EPISODE_NOT_FOUND" } });
    expect(
      await addReaction(deps, USER, {
        titleId: "aaaaaaaa-0000-4000-8000-0000000009ff",
        reaction: "tenso",
      }),
    ).toMatchObject({ ok: false, error: { code: "TITLE_NOT_FOUND" } });
  });
});

describe("removeReaction", () => {
  it("tira a reação e não falha se não existe", async () => {
    const { deps, watchEpisode } = setup();
    await watchEpisode();
    await addReaction(deps, USER, { episodeId: EP1.id, reaction: "tenso" });
    await removeReaction(deps, USER, { episodeId: EP1.id, reaction: "tenso" });
    expect(
      await removeReaction(deps, USER, {
        episodeId: EP1.id,
        reaction: "tenso",
      }),
    ).toMatchObject({ ok: true });
    expect(
      await getMyReactions(deps, USER, { episodeId: EP1.id }),
    ).toMatchObject({
      value: { reactions: [] },
    });
  });
});

describe("voteCharacter", () => {
  it("exige o item visto", async () => {
    const { deps } = setup();
    expect(
      await voteCharacter(deps, USER, { episodeId: EP1.id, ...VOTE }),
    ).toMatchObject({
      ok: false,
      error: { code: "NOT_WATCHED" },
    });
  });

  it("um voto por usuário: votar de novo troca; remover apaga", async () => {
    const { deps, watchEpisode, votes } = setup();
    await watchEpisode();
    await voteCharacter(deps, USER, { episodeId: EP1.id, ...VOTE });
    await voteCharacter(deps, USER, {
      episodeId: EP1.id,
      personId: "200",
      personName: "Beto Reis",
      character: null,
    });
    expect(votes).toHaveLength(1);
    expect(
      await getMyReactions(deps, USER, { episodeId: EP1.id }),
    ).toMatchObject({
      value: { vote: { personId: "200", character: null } },
    });
    await removeVote(deps, USER, { episodeId: EP1.id });
    expect(votes).toHaveLength(0);
  });

  it("só aceita quem está no elenco e usa o nome do servidor", async () => {
    const { deps, watchEpisode, votes } = setup();
    await watchEpisode();
    expect(
      await voteCharacter(deps, USER, {
        episodeId: EP1.id,
        personId: "999",
        personName: "Qualquer texto",
        character: null,
      }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    await voteCharacter(deps, USER, {
      episodeId: EP1.id,
      personId: "100",
      personName: "Texto forjado",
      character: "Outro",
    });
    expect(votes[0].vote).toEqual(VOTE);
  });

  it("recusa o voto se o elenco não pôde ser lido", async () => {
    const s = createFakeReactions({
      titles: { [SERIES]: "tv" },
      episodes: [EP1],
      cast: null,
    });
    await markEpisodeWatched(
      { library: s.library.deps.library, now: () => NOW },
      USER,
      { episodeId: EP1.id },
    );
    expect(
      await voteCharacter(s.deps, USER, { episodeId: EP1.id, ...VOTE }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  });

  it("valida o voto", async () => {
    const { deps, watchEpisode } = setup();
    await watchEpisode();
    for (const bad of [
      { personId: "abc" },
      { personName: "   " },
      { character: "" },
    ]) {
      expect(
        await voteCharacter(deps, USER, { episodeId: EP1.id, ...VOTE, ...bad }),
      ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    }
  });
});

describe("getReactionCounts", () => {
  it("soma todos os usuários sem identificar ninguém", async () => {
    const { deps, watchEpisode } = setup();
    await watchEpisode();
    await watchEpisode(OTHER_USER);
    await addReaction(deps, USER, { episodeId: EP1.id, reaction: "tenso" });
    await addReaction(deps, OTHER_USER, {
      episodeId: EP1.id,
      reaction: "tenso",
    });
    await addReaction(deps, OTHER_USER, {
      episodeId: EP1.id,
      reaction: "triste",
    });
    await voteCharacter(deps, USER, { episodeId: EP1.id, ...VOTE });
    await voteCharacter(deps, OTHER_USER, { episodeId: EP1.id, ...VOTE });
    const counts = await getReactionCounts(deps, USER, { episodeId: EP1.id });
    expect(counts).toEqual({
      ok: true,
      value: {
        reactions: [
          { reaction: "tenso", count: 2 },
          { reaction: "triste", count: 1 },
        ],
        votes: [{ ...VOTE, count: 2 }],
      },
    });
  });

  it("sem reação nem voto, não devolve nenhuma contagem", async () => {
    const { deps, watchEpisode } = setup();
    await watchEpisode(OTHER_USER);
    await addReaction(deps, OTHER_USER, {
      episodeId: EP1.id,
      reaction: "tenso",
    });
    await voteCharacter(deps, OTHER_USER, { episodeId: EP1.id, ...VOTE });
    await watchEpisode();
    expect(await getReactionCounts(deps, USER, { episodeId: EP1.id })).toEqual({
      ok: true,
      value: { reactions: [], votes: [] },
    });
  });

  it("cada contagem sai só a quem participou daquela parte", async () => {
    const { deps, watchEpisode } = setup();
    await watchEpisode();
    await watchEpisode(OTHER_USER);
    await addReaction(deps, OTHER_USER, {
      episodeId: EP1.id,
      reaction: "tenso",
    });
    await voteCharacter(deps, OTHER_USER, { episodeId: EP1.id, ...VOTE });
    const target = { episodeId: EP1.id };
    await addReaction(deps, USER, { ...target, reaction: "triste" });
    expect(await getReactionCounts(deps, USER, target)).toMatchObject({
      value: {
        reactions: [
          { reaction: "tenso", count: 1 },
          { reaction: "triste", count: 1 },
        ],
        votes: [],
      },
    });
    await removeReaction(deps, USER, { ...target, reaction: "triste" });
    await voteCharacter(deps, USER, { ...target, ...VOTE });
    expect(await getReactionCounts(deps, USER, target)).toMatchObject({
      value: { reactions: [], votes: [{ ...VOTE, count: 2 }] },
    });
  });

  it("tirar o voto volta a ocultar", async () => {
    const { deps, watchEpisode } = setup();
    await watchEpisode();
    await voteCharacter(deps, USER, { episodeId: EP1.id, ...VOTE });
    await removeVote(deps, USER, { episodeId: EP1.id });
    expect(await getReactionCounts(deps, USER, { episodeId: EP1.id })).toEqual({
      ok: true,
      value: { reactions: [], votes: [] },
    });
  });

  it("série não tem contagem", async () => {
    const { deps } = setup();
    expect(
      await getReactionCounts(deps, USER, { titleId: SERIES }),
    ).toMatchObject({ ok: false, error: { code: "NOT_REACTABLE" } });
  });
});
