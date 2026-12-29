import { afterAll, describe, expect, it } from "vitest";
import {
  addTmdbIds,
  createAccountExportRepository,
} from "./data-export-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  blocks,
  earlyAccessMembers,
  externalIds,
  ratingComparisons,
  recentSearches,
  titles,
} from "./schema";

afterAll(closeTestDb);

describe("exportação dos dados da conta", () => {
  it("junta o id do TMDB e o tipo de cada obra", async () => {
    await inRollback(async (tx) => {
      const [title] = await tx
        .insert(titles)
        .values({ mediaType: "tv", originalTitle: "Obra" })
        .returning({ id: titles.id });
      await tx.insert(externalIds).values({
        provider: "tmdb",
        entityType: "tv",
        externalId: "999000111",
        entityId: title.id,
      });
      const data = { biblioteca: [{ titleId: title.id }] };

      await addTmdbIds(data, tx);

      expect(data.biblioteca[0]).toMatchObject({
        tipo: "tv",
        tmdbId: 999000111,
      });
    });
  });

  it("traz só os registros da própria pessoa, sem o id dela", async () => {
    await inRollback(async (tx) => {
      const ana = await createUser(tx);
      const bia = await createUser(tx);
      await tx.insert(earlyAccessMembers).values({
        userId: ana,
        source: "manual",
        grantedBy: bia,
      });
      await tx.insert(blocks).values({ blockerId: ana, blockedId: bia });
      const [subject, other] = await tx
        .insert(titles)
        .values([
          { mediaType: "movie", originalTitle: "Avaliado" },
          { mediaType: "movie", originalTitle: "Comparado" },
        ])
        .returning({ id: titles.id });
      await tx.insert(ratingComparisons).values({
        userId: ana,
        sessionId: crypto.randomUUID(),
        titleId: subject.id,
        otherTitleId: other.id,
        otherHalfStars: 7,
        answer: "same",
      });
      await tx.insert(recentSearches).values([
        { userId: ana, kind: "query", term: "da ana" },
        { userId: bia, kind: "query", term: "da bia" },
      ]);

      const data = await asUser(tx, ana, (userTx) =>
        createAccountExportRepository(userTx).collect(ana),
      );

      expect(data.perfil).toHaveLength(1);
      expect(data.registrosDeAcesso).toEqual([]);
      expect(data.acessoAntecipado[0]).not.toHaveProperty("grantedBy");
      expect(data.avisosDeNovidadesPorEmail).toHaveLength(1);
      expect(data.bloqueios[0].bloqueado).toEqual(expect.any(String));
      expect(data.bloqueios).toHaveLength(1);
      expect(data.buscasRecentes.map((r) => r.term)).toEqual(["da ana"]);
      expect(data.buscasRecentes[0]).not.toHaveProperty("userId");
      expect(data.comparacoesDeNota).toMatchObject([
        { titulo: "Avaliado", outroTitulo: "Comparado" },
      ]);
    });
  });
});
