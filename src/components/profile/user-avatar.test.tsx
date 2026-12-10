import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UserAvatar } from "./user-avatar";

describe("UserAvatar", () => {
  it("sem foto mostra as iniciais do nome", () => {
    const html = renderToStaticMarkup(
      <UserAvatar displayName="Maria Souza" handle="maria" />,
    );
    expect(html).toContain("MS");
  });

  it("sem nome usa o início do nome de usuário e aceita texto forçado", () => {
    expect(renderToStaticMarkup(<UserAvatar handle="ana" />)).toContain("AN");
    expect(
      renderToStaticMarkup(<UserAvatar handle="ana" initials="?" />),
    ).toContain("?");
  });
});
