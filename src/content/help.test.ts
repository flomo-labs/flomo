import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { helpGroups } from "./help";
import imageSizes from "./help-images.json";

const questions = helpGroups.flatMap((group) => group.questions);

describe("ajuda", () => {
  it("não repete âncora", () => {
    const ids = questions.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("tem imagem nos dois temas para cada pergunta", () => {
    for (const { id } of questions) {
      expect(Object.keys(imageSizes), id).toContain(id);
      for (const theme of ["claro", "escuro"]) {
        const file = join(process.cwd(), "public/ajuda", `${id}-${theme}.png`);
        expect(existsSync(file), file).toBe(true);
      }
    }
  });

  it("só aponta para páginas que existem", () => {
    for (const part of questions.flatMap((item) => item.answer)) {
      if (typeof part === "string") continue;
      const path = part.href.split("?")[0];
      const page = join(process.cwd(), "src/app/(publico)", path, "page.tsx");
      expect(existsSync(page), part.href).toBe(true);
    }
  });
});
