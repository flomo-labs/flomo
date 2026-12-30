// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivityList, type ActivityListLabels } from "./activity-list";

const labels: ActivityListLabels = {
  emptyTitle: "Siga seus amigos",
  empty: "Aqui aparece a atividade.",
  quietTitle: "Nada por aqui ainda",
  quiet: "Sem atividade recente.",
  findPeople: "Buscar pessoas",
  loadMore: "Ver mais",
  loading: "Carregando…",
  errorTitle: "A atividade não carregou",
  error: "Falhou agora.",
  retry: "Tentar de novo",
};

const props = {
  labels,
  items: [],
  followsAnyone: false,
  hasMore: false,
  failed: false,
  pending: false,
  onLoad: () => {},
};

afterEach(cleanup);

describe("ActivityList", () => {
  it("convida a seguir quem não segue ninguém", () => {
    render(<ActivityList {...props} />);
    expect(screen.getByText("Siga seus amigos")).toBeDefined();
    expect(
      screen.getByRole("button", { name: "Buscar pessoas" }),
    ).toHaveProperty("pathname", "/buscar");
  });

  it("não manda seguir de novo quando não há atividade recente", () => {
    render(<ActivityList {...props} followsAnyone />);
    expect(screen.getByText("Nada por aqui ainda")).toBeDefined();
    expect(screen.queryByText("Siga seus amigos")).toBeNull();
  });

  it("não mostra o vazio enquanto carrega", () => {
    render(<ActivityList {...props} items={null} />);
    expect(screen.getByText("Carregando…")).toBeDefined();
    expect(screen.queryByText("Siga seus amigos")).toBeNull();
  });

  it("oferece tentar de novo no erro", async () => {
    const onLoad = vi.fn();
    render(<ActivityList {...props} items={null} failed onLoad={onLoad} />);
    expect(screen.getByText("A atividade não carregou")).toBeDefined();
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" }),
    );
    expect(onLoad).toHaveBeenCalledWith(null);
  });
});

describe("comentário na atividade (#747)", () => {
  it("é um link para o comentário e avisa a folha ao ser aberto", async () => {
    const onNavigate = vi.fn();
    render(
      <ActivityList
        {...props}
        onNavigate={onNavigate}
        items={[
          {
            key: "k",
            kind: "comment",
            actor: {
              handle: "ana",
              name: "Ana",
              displayName: "Ana",
              avatarUrl: null,
            },
            verb: "comentou em",
            titleName: "Série",
            titleHref: "/titulo/t",
            range: null,
            stars: null,
            team: null,
            comment: {
              text: "Comentário com spoiler.",
              spoiler: true,
              href: "/titulo/t?comentario=c",
            },
            occurredAt: new Date().toISOString(),
            cursor: { cursorAt: "x", eventKey: "k" },
          },
        ]}
      />,
    );
    const link = screen.getByRole("link", { name: "Comentário com spoiler." });
    expect(link.getAttribute("href")).toBe("/titulo/t?comentario=c");
    link.addEventListener("click", (event) => event.preventDefault());
    await userEvent.click(link);
    expect(onNavigate).toHaveBeenCalled();
  });
});
