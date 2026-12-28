import { afterAll, describe, expect, it } from "vitest";
import { createAccountExportRepository } from "./data-export-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { blocks, earlyAccessMembers, recentSearches } from "./schema";

afterAll(closeTestDb);

describe("exportação dos dados da conta", () => {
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
    });
  });
});
