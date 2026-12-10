import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SocialLinks } from "./social-links";

describe("SocialLinks", () => {
  it("não desenha nada sem links", () => {
    expect(
      renderToStaticMarkup(<SocialLinks links={[]} listLabel="Redes" />),
    ).toBe("");
  });

  it("abre em outra aba, sem opener e com rótulo acessível", () => {
    const html = renderToStaticMarkup(
      <SocialLinks
        listLabel="Redes sociais"
        links={[
          {
            network: "x" as const,
            href: "https://x.com/ana",
            label: "X",
            ariaLabel: "X: ana (abre em outra aba)",
          },
        ]}
      />,
    );
    expect(html).toContain('aria-label="Redes sociais"');
    expect(html).toContain('href="https://x.com/ana"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain("noopener");
    expect(html).toContain("nofollow");
    expect(html).toContain('aria-label="X: ana (abre em outra aba)"');
    expect(html).toContain("<svg");
  });
});
