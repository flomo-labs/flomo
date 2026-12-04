// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CommentCard,
  type CommentCardData,
  type CommentCardLabels,
} from "./comment-card";

vi.mock("@/app/_comments/actions", () => ({
  addCommentLike: vi.fn(),
  removeCommentLike: vi.fn(),
}));

const labels: CommentCardLabels = {
  anonymousAuthor: "Pessoa do Flomo",
  spoilers: "Spoiler",
  spoilerHidden: "Este comentário tem spoiler.",
  showSpoiler: "Mostrar spoiler",
  hideSpoiler: "Esconder spoiler",
  edited: "editado",
  likes: {
    like: "Curtir comentário",
    unlike: "Remover curtida",
    failed: "Não foi possível curtir este comentário.",
  },
  report: {
    label: "Denunciar",
    aria: "Denunciar comentário de {name}",
    subject: "Denúncia de comentário no Flomo",
    body: "Página: {url}\nAutor: {author}\nComentário: {id}",
  },
};

const base: CommentCardData = {
  id: "c1",
  body: "Que final!",
  containsSpoilers: false,
  edited: false,
  likeCount: 0,
  likedByMe: false,
  date: "17 de nov. de 2026",
  author: { handle: "maria", displayName: "Maria Souza" },
};

afterEach(cleanup);

describe("CommentCard: denunciar", () => {
  it("abre o e-mail de contato com o comentário e o autor", () => {
    render(<CommentCard comment={base} labels={labels} />);
    const link = screen.getByRole("link", {
      name: "Denunciar comentário de Maria Souza",
    });
    const href = link.getAttribute("href") ?? "";
    expect(href.startsWith("mailto:contato@flomo.com.br?")).toBe(true);
    const body = decodeURIComponent(href.split("body=")[1]);
    expect(body).toContain("Autor: maria");
    expect(body).toContain("Comentário: c1");
  });
});

describe("CommentCard", () => {
  it("mostra autor com link para o perfil, data e texto", () => {
    render(<CommentCard comment={base} labels={labels} />);
    expect(
      screen.getByRole("link", { name: /^MSMaria Souza$/ }),
    ).toHaveProperty("href", expect.stringContaining("/@maria"));
    expect(screen.getByText("Que final!")).toBeTruthy();
    expect(screen.getByText("17 de nov. de 2026")).toBeTruthy();
    expect(screen.queryByText("editado")).toBeNull();
  });

  it("usa o @handle sem nome de exibição e avisa quando foi editado", () => {
    render(
      <CommentCard
        comment={{
          ...base,
          edited: true,
          author: { handle: "joao", displayName: null },
        }}
        labels={labels}
      />,
    );
    expect(screen.getByText("@joao")).toBeTruthy();
    expect(screen.getByText("editado")).toBeTruthy();
  });

  it("autor sem perfil legível aparece como rótulo neutro, sem link", () => {
    render(<CommentCard comment={{ ...base, author: null }} labels={labels} />);
    expect(screen.getByText("Pessoa do Flomo")).toBeTruthy();
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toMatch(/^mailto:/);
  });

  it("esconde o texto com spoiler até a pessoa pedir", async () => {
    const user = userEvent.setup();
    render(
      <CommentCard
        comment={{ ...base, containsSpoilers: true, body: "Ele morre" }}
        labels={labels}
      />,
    );
    expect(screen.queryByText("Ele morre")).toBeNull();
    expect(screen.getByText("Este comentário tem spoiler.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Mostrar spoiler" }));
    expect(screen.getByText("Ele morre")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Esconder spoiler" }));
    expect(screen.queryByText("Ele morre")).toBeNull();
  });
});
