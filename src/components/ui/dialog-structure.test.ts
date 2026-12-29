import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Todo diálogo e bottom sheet tem DialogHeader e DialogBody (obrigatórios) e,
// se quiser, DialogFooter. Aqui só se confere que quem desenha um cabeçalho
// também desenha o corpo, e que nenhuma tela monta o popup do Base UI direto
// (o `DialogContent` é o único dono da estrutura).
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : [];
  });
}

const count = (text: string, tag: string) =>
  (text.match(new RegExp(`<${tag}[\\s>]`, "g")) ?? []).length;

describe("estrutura de diálogos", () => {
  const sources = files("src").map(
    (path) => [path, readFileSync(path, "utf8")] as const,
  );

  it("cada DialogHeader tem um DialogBody no mesmo arquivo", () => {
    const bad = sources
      .filter(([, text]) => count(text, "DialogHeader") > 0)
      .filter(
        ([, text]) => count(text, "DialogBody") < count(text, "DialogHeader"),
      )
      .map(([path]) => path);
    expect(bad).toEqual([]);
  });

  it("DialogContent sem DialogHeader só delega a um componente que o tem", () => {
    const delegating = new Set([
      "src/app/_library/season-mark-dialog.tsx",
      // Cabeçalho e corpo vêm de `ComparisonFlow`.
      "src/app/_ratings/rating-comparison.tsx",
      // Cabeçalho e corpo vêm de `ShareImage`.
      "src/components/story/story-share-dialog.tsx",
      "src/components/rewatch/share/rewatch-share.tsx",
    ]);
    const bad = sources
      .filter(([path]) => path !== "src/components/ui/dialog.tsx")
      .filter(([, text]) => count(text, "DialogContent") > 0)
      .filter(([, text]) => count(text, "DialogHeader") === 0)
      .map(([path]) => path)
      .filter((path) => !delegating.has(path));
    expect(bad).toEqual([]);
  });

  it("ninguém monta o Popup do Base UI direto", () => {
    const bad = sources
      .filter(([path]) => path !== "src/components/ui/dialog.tsx")
      .filter(([, text]) => /DialogPrimitive\.Popup/.test(text))
      .map(([path]) => path);
    expect(bad).toEqual([]);
  });
});
