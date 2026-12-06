import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { readImportFiles } from "./read-files";

// Amostras sintéticas: nenhum dado real de pessoa.
const csv =
  "Date,Name,Year,Letterboxd URI\n2024-02-01,Filme B,1999,https://x/b";

function zipFile(entries: Record<string, string>, name = "export.zip"): File {
  const data: Record<string, Uint8Array> = {};
  for (const [path, text] of Object.entries(entries))
    data[path] = strToU8(text);
  return new File([zipSync(data)], name);
}

describe("readImportFiles", () => {
  it("abre o zip e guarda só os arquivos que os parsers usam", async () => {
    const texts = await readImportFiles([
      zipFile({
        "pasta/watched.csv": csv,
        "pasta/profile.csv": "Username\nfulano",
        "pasta/likes/films.csv": "x",
      }),
    ]);
    expect(Object.keys(texts)).toEqual(["watched.csv"]);
    expect(texts["watched.csv"]).toBe(csv);
  });

  it("abre um zip dentro de outro", async () => {
    const inner = zipSync({ "tracking-prod-records.csv": strToU8("a,b") });
    const outer = new File(
      [zipSync({ "gdpr.zip": inner, "leia-me.txt": strToU8("oi") })],
      "tvtime.zip",
    );
    const texts = await readImportFiles([outer]);
    expect(Object.keys(texts)).toEqual(["tracking-prod-records.csv"]);
  });

  it("aceita CSV solto e ignora o que não conhece", async () => {
    const texts = await readImportFiles([
      new File([csv], "watched.csv"),
      new File(["x"], "foto.png"),
    ]);
    expect(Object.keys(texts)).toEqual(["watched.csv"]);
  });

  it("falha com zip corrompido", async () => {
    await expect(
      readImportFiles([new File(["isso não é zip"], "x.zip")]),
    ).rejects.toBeDefined();
  });
});
