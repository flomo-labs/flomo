import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VIEWER_PROFILES } from "@/domain/recap/profile";
import { insigniaUrl } from "./insignia";

describe("insigniaUrl", () => {
  it.each(VIEWER_PROFILES.map((p) => p.id))(
    "%s tem o arquivo em cada tamanho",
    (id) => {
      for (const size of ["sm", "lg", "xl"] as const) {
        expect(existsSync(`public${insigniaUrl(id, size)}`)).toBe(true);
      }
    },
  );
});
