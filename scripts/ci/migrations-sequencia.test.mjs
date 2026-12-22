import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ULTIMA_COM_EXCECOES, verificarMigrations } from "./migrations-sequencia.mjs";

const U = ULTIMA_COM_EXCECOES;
const nome = (n) => `${String(n).padStart(4, "0")}_x`;

// Monta um cenário válido com migrations 0..total-1.
function cenario(total = U + 3) {
  const entries = [];
  const sqls = [];
  const snapshots = {};
  for (let i = 0; i < total; i++) {
    entries.push({ idx: i, tag: nome(i), when: 1000 + i });
    sqls.push(`${nome(i)}.sql`);
    snapshots[i] = { id: `id${i}`, prevId: i === 0 ? "0" : `id${i - 1}` };
  }
  return { journal: { entries }, sqls, snapshots };
}

describe("verificarMigrations", () => {
  it("aceita uma sequência consistente", () => {
    expect(verificarMigrations(cenario())).toEqual([]);
  });

  it("falha com número duplicado", () => {
    const c = cenario();
    c.sqls.push(`${nome(U + 1).replace("_x", "_outra")}.sql`);
    const erros = verificarMigrations(c).join("\n");
    expect(erros).toContain("duplicado");
  });

  it("falha com buraco na sequência", () => {
    const c = cenario();
    c.sqls = c.sqls.filter((s) => !s.startsWith(`${String(U + 1).padStart(4, "0")}_`));
    c.journal.entries = c.journal.entries.filter((e) => e.idx !== U + 1);
    expect(verificarMigrations(c).join("\n")).toContain("Buraco");
  });

  it("falha com entrada do journal fora de ordem", () => {
    const c = cenario();
    const [a, b] = [c.journal.entries[U + 1], c.journal.entries[U + 2]];
    c.journal.entries[U + 1] = b;
    c.journal.entries[U + 2] = a;
    expect(verificarMigrations(c).join("\n")).toContain("fora de ordem");
  });

  it("falha com data do journal que não cresce", () => {
    const c = cenario();
    c.journal.entries[U + 2].when = 1;
    expect(verificarMigrations(c).join("\n")).toContain("data");
  });

  it("falha com .sql fora do journal e journal sem .sql", () => {
    const c = cenario();
    c.sqls.push(`${nome(c.sqls.length)}.sql`);
    expect(verificarMigrations(c).join("\n")).toContain("não está no journal");
    const d = cenario();
    d.sqls.pop();
    expect(verificarMigrations(d).join("\n")).toContain("não tem arquivo");
  });

  it("falha com snapshot que não encadeia com o anterior", () => {
    const c = cenario();
    c.snapshots[U + 2].prevId = "outro";
    expect(verificarMigrations(c).join("\n")).toContain("não encadeia");
  });

  it("falha com snapshot ausente", () => {
    const c = cenario();
    delete c.snapshots[U + 1];
    expect(verificarMigrations(c).join("\n")).toContain("Falta o snapshot");
  });

  it("tolera as exceções do histórico até a última marcada", () => {
    const c = cenario();
    c.journal.entries[U].when = 1;
    delete c.snapshots[U - 5];
    c.snapshots[U - 3].prevId = "antigo";
    expect(verificarMigrations(c)).toEqual([]);
  });

  it("aceita a pasta drizzle/ real", () => {
    const pasta = fileURLToPath(new URL("../../drizzle/", import.meta.url));
    const journal = JSON.parse(readFileSync(`${pasta}meta/_journal.json`, "utf8"));
    const sqls = readdirSync(pasta).filter((f) => f.endsWith(".sql"));
    const snapshots = {};
    for (const f of readdirSync(`${pasta}meta`)) {
      const m = /^(\d{4})_snapshot\.json$/.exec(f);
      if (m) {
        const { id, prevId } = JSON.parse(readFileSync(`${pasta}meta/${f}`, "utf8"));
        snapshots[Number(m[1])] = { id, prevId };
      }
    }
    expect(verificarMigrations({ journal, sqls, snapshots })).toEqual([]);
  });
});
