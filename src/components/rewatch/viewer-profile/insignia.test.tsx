import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VIEWER_PROFILES } from "@/domain/recap/profile";
import { Insignia } from "./insignia";

describe("Insignia", () => {
  it.each(VIEWER_PROFILES.map((p) => p.id))(
    "%s desenha sem número quebrado e com recorte próprio",
    (id) => {
      const svg = renderToStaticMarkup(<Insignia id={id} />);
      expect(svg).not.toMatch(/NaN|undefined/);
      expect(svg).toContain(`id="insignia-${id}"`);
      expect(svg).toContain('aria-hidden="true"');
    },
  );
});
