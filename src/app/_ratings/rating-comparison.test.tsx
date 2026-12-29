// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { rateItem } from "./actions";
import { compareItemRating } from "./comparison-actions";
import { ComparisonFlow, type ComparisonLabels } from "./comparison-flow";
import { RatingComparison } from "./rating-comparison";

vi.mock("./actions", () => ({ rateItem: vi.fn() }));
vi.mock("./comparison-actions", () => ({ compareItemRating: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const title = (name: string) => ({
  titleId: name,
  episodeId: null,
  name,
  posterPath: null,
  seasonNumber: null,
  episodeNumber: null,
});

const labels: ComparisonLabels = {
  trigger: "Tira-teima",
  close: "Fechar",
  question: "De qual filme você gostou mais?",
  rounds: ["1", "2", "3", "4"],
  same: "Gostei igual",
  skip: "Pular",
  suggestion: "Nota sugerida",
  save: "Salvar nota",
  notNow: "Agora não",
  insufficient: "Avalie pelo menos {min} filmes.",
  inconclusive: "Sem sugestão",
  loading: "Carregando...",
  retry: "Tentar de novo",
  failed: "Falhou",
};

function open() {
  render(
    <RatingComparison
      target={{ titleId: "novo" }}
      starLabels={{ group: "Sua nota", options: [] }}
      labels={labels}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Tira-teima" }));
}

describe("RatingComparison", () => {
  it("compara, sugere e só salva na confirmação", async () => {
    vi.mocked(compareItemRating)
      .mockResolvedValueOnce({
        ok: true,
        value: {
          status: "ask",
          round: 1,
          subject: title("Novo"),
          other: title("Antigo"),
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        value: { status: "done", halfStars: 8 },
      });
    vi.mocked(rateItem).mockResolvedValue({ ok: true, value: {} });
    open();

    const other = await screen.findByRole("button", { name: "Antigo" });
    await waitFor(() => expect(other).toHaveProperty("disabled", false));
    fireEvent.click(other);
    expect(vi.mocked(compareItemRating).mock.calls[1][0]).toMatchObject({
      answer: { other: { titleId: "Antigo" }, choice: "other" },
    });
    const save = await screen.findByRole("button", { name: "Salvar nota" });
    expect(rateItem).not.toHaveBeenCalled();
    await waitFor(() => expect(save).toHaveProperty("disabled", false));
    fireEvent.click(save);
    await waitFor(() =>
      expect(rateItem).toHaveBeenCalledWith({ titleId: "novo", halfStars: 8 }),
    );
  });

  it("explica o que falta quando há poucas notas", async () => {
    vi.mocked(compareItemRating).mockResolvedValue({
      ok: true,
      value: {
        status: "insufficient",
        rated: 2,
        distinct: 1,
        minRated: 5,
        minDistinct: 3,
      },
    });
    open();
    expect(await screen.findByText(/pelo menos 5 filmes/)).toBeDefined();
  });

  it("dentro de outra folha, volta sem abrir um diálogo novo", () => {
    vi.mocked(compareItemRating).mockReturnValue(new Promise(() => {}));
    const onLeave = vi.fn();
    render(
      <Dialog open>
        <DialogContent>
          <ComparisonFlow
            target={{ titleId: "novo" }}
            starLabels={{ group: "Sua nota", options: [] }}
            labels={labels}
            backLabel="Voltar"
            onLeave={onLeave}
          />
        </DialogContent>
      </Dialog>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(onLeave).toHaveBeenCalled();
    expect(rateItem).not.toHaveBeenCalled();
  });
});
