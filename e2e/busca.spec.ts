import { devices, expect, test, type Page } from "@playwright/test";
import { signUpAndSignIn } from "./support/auth";
import { SLOW } from "./support/profile";

// Fluxo da busca no celular (#458): tela cheia aberta pela lupa, sugestões nas
// duas seções, "Ver tudo", ação rápida, menu "⋯", buscas recentes e a folha de
// filtros do Descobrir. Catálogo do TMDB falso (e2e/tmdb-fake/).
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } =
  devices["Pixel 7"];
test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

const SERIES = "Série de Teste do Flomo";
const MOVIE = "Filme de Teste do Flomo";

test.beforeEach(async ({ context }) => {
  await signUpAndSignIn(context);
});

// Abre a busca pela lupa do cabeçalho e devolve o campo.
async function openSearch(page: Page) {
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  const field = page.getByRole("combobox", { name: "Filme ou série" });
  await expect(field).toBeFocused();
  return field;
}

function suggestions(page: Page) {
  return page.getByRole("listbox", { name: "Sugestões de títulos" });
}

function recents(page: Page) {
  return page.getByRole("listbox", { name: "Buscas recentes" });
}

test("sugestões, ação rápida, 'Ver tudo' e menu de ações", async ({ page }) => {
  await page.goto("/descobrir");
  const field = await openSearch(page);
  await field.fill("flomo");

  await expect(suggestions(page).getByRole("option")).toHaveCount(2, {
    timeout: SLOW,
  });
  await expect(
    page.getByRole("heading", { name: "Usuários", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Nenhum usuário encontrado para “flomo”."),
  ).toBeVisible({ timeout: SLOW });

  // Ação rápida na sugestão: guarda em Quero ver sem sair da busca.
  await page
    .getByRole("button", { name: `Adicionar ${SERIES} à biblioteca` })
    .click();
  await expect(
    page.getByRole("button", { name: `Remover ${SERIES} de Quero ver` }),
  ).toBeVisible({ timeout: SLOW });

  await page
    .getByRole("button", {
      name: "Ver tudo em Séries e filmes para “flomo”",
    })
    .click();
  await expect(page).toHaveURL(/\/buscar\?q=flomo$/);
  await expect(page.getByRole("link", { name: MOVIE })).toBeVisible({
    timeout: SLOW,
  });

  // Menu "⋯" do resultado que já está na biblioteca.
  const menu = page.getByRole("button", { name: `Mais ações para ${SERIES}` });
  await menu.click();
  await page.getByRole("menuitemradio", { name: "Pausado" }).click();
  await expect(
    page.getByRole("img", { name: `${SERIES} está em Pausado` }),
  ).toBeVisible({ timeout: SLOW });

  await expect(page.getByRole("menu")).toHaveCount(0);
  await menu.click();
  await page
    .getByRole("menuitem", { name: "Remover da biblioteca" })
    .click();
  await expect(
    page.getByRole("button", { name: `Adicionar ${SERIES} à biblioteca` }),
  ).toBeVisible({ timeout: SLOW });
});

test("buscas recentes: guardar, repetir, remover e limpar", async ({
  page,
}) => {
  await page.goto("/descobrir");

  // Um termo buscado e uma sugestão aceita entram nas recentes.
  let field = await openSearch(page);
  await field.fill("flomo");
  await expect(suggestions(page).getByRole("option")).toHaveCount(2, {
    timeout: SLOW,
  });
  await field.press("Enter");
  await expect(page).toHaveURL(/\/buscar\?q=flomo$/);

  field = await openSearch(page);
  await field.fill("flomo");
  await suggestions(page)
    .getByRole("option", { name: new RegExp(MOVIE) })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: MOVIE })).toBeVisible(
    { timeout: SLOW },
  );

  // Mais nova primeiro. Tocar no termo refaz a busca.
  await openSearch(page);
  const items = recents(page).getByRole("option");
  await expect(items).toHaveCount(2, { timeout: SLOW });
  await expect(items.first()).toContainText(MOVIE);
  await items.filter({ hasNotText: MOVIE }).click();
  await expect(page).toHaveURL(/\/buscar\?q=flomo$/);

  await openSearch(page);
  await expect(items).toHaveCount(2, { timeout: SLOW });
  await page
    .getByRole("button", { name: `Remover “${MOVIE}” das buscas recentes` })
    .click();
  await expect(items).toHaveCount(1);
  await expect(items).toContainText("flomo");

  await page
    .getByRole("button", { name: "Limpar as buscas recentes" })
    .click();
  await expect(recents(page)).toHaveCount(0);

  // A limpeza foi gravada: segue vazio depois de recarregar.
  await page.reload();
  field = await openSearch(page);
  await field.fill("flomo");
  await expect(suggestions(page).getByRole("option")).toHaveCount(2, {
    timeout: SLOW,
  });
  await field.fill("");
  await expect(recents(page)).toHaveCount(0);
});

test("folha de filtros do Descobrir", async ({ page }) => {
  await page.goto("/descobrir");
  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Filtros" });

  // As escolhas valem na hora, com a folha aberta.
  await sheet.getByRole("checkbox", { name: "Drama" }).click();
  await expect(page).toHaveURL(/[?&]genero=/, { timeout: SLOW });
  await sheet.getByRole("radio", { name: "2010s" }).click();
  await expect(page).toHaveURL(/[?&]decada=2010s/, { timeout: SLOW });
  await expect(sheet.getByRole("checkbox", { name: "Drama" })).toBeChecked();

  await sheet.getByRole("button", { name: "Concluir" }).click();
  await expect(sheet).toBeHidden();
  const filters = page.getByRole("button", { name: "Filtros · 2" });
  await expect(filters).toBeVisible();

  await page.getByRole("button", { name: "Remover filtro 2010s" }).click();
  await expect(page).not.toHaveURL(/[?&]decada=/, { timeout: SLOW });

  await page.getByRole("button", { name: "Filtros · 1" }).click();
  await sheet.getByRole("button", { name: "Limpar", exact: true }).click();
  await expect(page).not.toHaveURL(/[?&]genero=/, { timeout: SLOW });
  await expect(
    sheet.getByRole("checkbox", { name: "Drama" }),
  ).not.toBeChecked();
});
