import { writeFileSync } from "node:fs";
import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";
import postgres from "postgres";
import { signUpAndSignIn } from "./support/auth";
import { ensureFollowLimits } from "./support/follow-limits";
import { finishBirthDate, SLOW } from "./support/profile";

// Gera as imagens da Ajuda (`public/ajuda/`) e os tamanhos delas
// (`src/content/help-images.json`). Não é um teste: só roda a pedido, num banco
// local recém-criado (os nomes de usuário são fixos) e com os títulos
// inventados:
//   CAPTURAR_AJUDA=1 TMDB_FAKE_SERIES_NAME="Farol do Norte" \
//   TMDB_FAKE_MOVIE_NAME="A Última Estação" pnpm test:e2e ajuda-capturas
test.skip(!process.env.CAPTURAR_AJUDA, "só para gerar as imagens da Ajuda");

const { viewport, userAgent, isMobile, hasTouch } = devices["Pixel 7"];
test.use({
  actionTimeout: 20_000,
  viewport,
  userAgent,
  isMobile,
  hasTouch,
  deviceScaleFactor: 2,
  colorScheme: "light",
});

const SERIES = process.env.TMDB_FAKE_SERIES_NAME ?? "Série de Teste do Flomo";
const MOVIE = process.env.TMDB_FAKE_MOVIE_NAME ?? "Filme de Teste do Flomo";
const sizes: Record<string, { width: number; height: number }> = {};

// Recorta a área que junta os elementos de `frame` (com folga), contorna os de
// `highlight` e salva nos dois temas. Menus, barras e cabeçalho fixos ficam
// fora, a não ser que o recorte seja deles.
async function capture(
  page: Page,
  id: string,
  frame: Locator[],
  highlight: Locator[] = [],
  { keepFixed = false } = {},
) {
  await page.waitForLoadState("networkidle");
  await frame[0].evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(800);
  if (!keepFixed) {
    await page.evaluate(() => {
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        if (
          getComputedStyle(el).position === "fixed" &&
          !el.closest('[role="dialog"], [role="menu"]') &&
          !el.querySelector('[role="dialog"], [role="menu"]')
        ) {
          el.style.visibility = "hidden";
        }
      }
    });
  }
  for (const target of highlight) {
    await target.evaluate((el: HTMLElement) => {
      el.style.outline = "3px solid #d50f66";
      el.style.outlineOffset = el.matches("a") ? "-3px" : "3px";
    });
  }
  const boxes = await Promise.all(frame.map((f) => f.boundingBox()));
  const found = boxes.map((box) => box!);
  const pad = 12;
  const x = Math.max(0, Math.min(...found.map((b) => b.x)) - pad);
  const y = Math.max(0, Math.min(...found.map((b) => b.y)) - pad);
  const right = Math.min(
    viewport.width,
    Math.max(...found.map((b) => b.x + b.width)) + pad,
  );
  const bottom = Math.min(
    viewport.height,
    Math.max(...found.map((b) => b.y + b.height)) + pad,
  );
  const clip = {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(right - x),
    height: Math.round(bottom - y),
  };
  for (const theme of ["claro", "escuro"]) {
    await page.evaluate((dark) => {
      document.documentElement.classList.toggle("dark", dark);
    }, theme === "escuro");
    await page.waitForTimeout(400);
    await page.screenshot({
      path: `public/ajuda/${id}-${theme}.png`,
      clip,
      animations: "disabled",
    });
  }
  sizes[id] = { width: clip.width * 2, height: clip.height * 2 };
  await page.evaluate(() => document.documentElement.classList.remove("dark"));
}

// Fecha os avisos do topo, para não entrarem nos recortes.
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await page.addStyleTag({
    content:
      'main section:has(button[aria-label="Dispensar aviso"]) { display: none !important }',
  });
}

async function register(page: Page, handle: string) {
  await open(page, "/cadastro");
  await page.getByLabel("Nome de usuário").fill(handle);
  await page.getByRole("button", { name: "Continuar" }).click();
  await finishBirthDate(page);
}

test("imagens da Ajuda", async ({ page, context, browser }) => {
  test.setTimeout(400_000);
  const sql = postgres(process.env.DATABASE_URL_MIGRATIONS!);
  await sql`insert into early_access_features (key, name, state)
    values ('importacao', 'Importar histórico', 'all')
    on conflict (key) do update set state = 'all'`;
  await sql`insert into early_access_features (key, name, state)
    values ('atividade-amigos', 'Atividade dos amigos', 'all')
    on conflict (key) do update set state = 'all'`;
  await sql.end();

  await ensureFollowLimits();

  await signUpAndSignIn(context, "Ana Souza");
  await register(page, "ana.souza");

  const otherContext = await browser.newContext();
  await signUpAndSignIn(otherContext, "Marina Alves");
  const other = await otherContext.newPage();
  await register(other, "marina.alves");

  const main = page.getByRole("main");

  // Guardar pela busca (o filme fica em Quero ver).
  await open(page, "/buscar?q=flomo");
  const addMovie = page.getByRole("button", {
    name: `Adicionar ${MOVIE} à biblioteca`,
  });
  const movieRow = main.getByRole("listitem").filter({ hasText: MOVIE });
  await capture(page, "guardar", [movieRow], [addMovie]);
  await addMovie.click();
  await expect(
    page.getByRole("button", { name: `Remover ${MOVIE} de Quero ver` }),
  ).toBeVisible({ timeout: SLOW });

  await page.getByRole("link", { name: SERIES }).click();
  await expect(page).toHaveURL(/titulo/);
  const titleUrl = page.url();
  const season = page.getByRole("region", { name: "Temporada 1" });
  const markSeason = page.getByRole("button", {
    name: "Marcar temporada como vista",
  });
  const episode = season.getByRole("listitem").first();
  const circle = episode.getByRole("button", { name: "Marcar como assistido" });
  await capture(page, "marcar", [markSeason, episode], [markSeason, circle]);

  await open(page, titleUrl);
  await circle.click();
  const date = episode.getByRole("button", { name: /Assistido/ });
  await expect(date).toBeVisible({ timeout: SLOW });
  await open(page, titleUrl);
  await capture(page, "data", [episode], [date]);
  await open(page, titleUrl);
  await capture(
    page,
    "nota",
    [episode],
    [episode.getByRole("button", { name: /nota/i }).first()],
  );

  await open(page, titleUrl);
  await episode.getByRole("button", { name: "Desmarcar" }).click();
  const dialog = page.getByRole("dialog");
  await capture(page, "rever", [dialog], [], { keepFixed: true });

  await open(page, titleUrl);
  await page.getByRole("button", { name: /Na biblioteca/ }).click();
  await capture(page, "pausar", [dialog], [], { keepFixed: true });

  await open(page, titleUrl);
  await page.getByRole("button", { name: "Ver todos os comentários" }).click();
  const comments = page.getByRole("complementary", { name: "Comentários" });
  await comments.getByRole("textbox", { name: "Seu comentário" }).click();
  const spoiler = page.getByRole("checkbox", {
    name: "Este comentário tem spoiler",
  });
  await capture(
    page,
    "comentar",
    [comments],
    [page.getByText("Este comentário tem spoiler").first()],
  );
  await expect(spoiler).toBeAttached();

  await open(page, "/seguintes");
  const tabs = page
    .getByRole("link", { name: "Em breve" })
    .or(page.getByRole("tab", { name: "Em breve" }));
  const first = main.getByRole("listitem").filter({ hasText: SERIES }).first();
  await capture(page, "seguintes", [tabs, first], [tabs]);

  await open(page, "/biblioteca");
  await capture(page, "situacoes", [
    page.getByRole("region", { name: "Ver só Séries" }),
    page.getByRole("region", { name: "Ver só Filmes" }),
  ]);

  await open(page, "/descobrir");
  const filters = page.getByRole("button", { name: /^Filtros/ });
  await capture(
    page,
    "descobrir",
    [page.getByRole("heading", { name: "Descobrir" }), filters],
    [filters],
  );

  await open(page, "/buscar?tipo=pessoas&q=marina");
  const usersTab = page.getByRole("tab", { name: "Usuários" });
  const person = main.getByRole("listitem").filter({ hasText: "Marina" });
  await expect(person).toBeVisible({ timeout: SLOW });
  const options = page.getByRole("button", { name: /^Mais opções para/ });
  await capture(page, "seguir", [usersTab, person], [usersTab, options]);

  await open(page, "/@marina.alves");
  await page.getByRole("button", { name: /Mais/ }).first().click();
  const menu = page.getByRole("menu");
  await capture(
    page,
    "bloquear",
    [main.getByRole("heading").first(), menu],
    [],
    {
      keepFixed: true,
    },
  );

  await open(page, "/configuracoes/perfil");
  const privateBox = page.getByRole("checkbox", { name: "Perfil privado" });
  await capture(
    page,
    "privado",
    [privateBox, page.getByRole("button", { name: /^Salvar/ }).first()],
    [privateBox.locator("..")],
  );

  await open(page, "/seguintes");
  const bell = page
    .getByRole("banner")
    .locator('[aria-label^="Notificaç"]:visible')
    .first();
  await capture(
    page,
    "notificacoes",
    [page.getByRole("banner").locator("a:visible").first(), bell],
    [bell],
    {
      keepFixed: true,
    },
  );

  await open(page, "/configuracoes/aparencia");
  await capture(page, "tema", [
    main.getByRole("heading", { name: "Tema" }),
    main.getByText("Automático", { exact: true }),
    main.getByText("Escuro", { exact: true }),
  ]);

  await open(page, "/configuracoes");
  const importRow = main.getByRole("link", { name: /^Importar/ });
  await capture(
    page,
    "importar",
    [main.getByRole("link", { name: /^Conta/ }), importRow],
    [importRow],
  );

  await open(page, "/configuracoes/conta");
  const exportButton = page.getByRole("button", { name: /dados/i }).first();
  await capture(
    page,
    "exportar",
    [page.getByRole("heading", { name: "Seus dados" }), exportButton],
    [exportButton],
  );
  await open(page, "/configuracoes/conta");
  const deleteButton = page.getByRole("button", { name: /Excluir/ }).first();
  await capture(
    page,
    "excluir",
    [
      page.getByRole("heading", { name: "Conta", exact: true }).last(),
      deleteButton,
    ],
    [deleteButton],
  );

  // Atividade dos amigos: a outra pessoa marca um episódio depois de seguida.
  await open(page, "/@marina.alves");
  await page.getByRole("button", { name: "Seguir Marina Alves" }).click();
  await expect(
    page
      .getByRole("button", { name: /Marina Alves$/ })
      .filter({ hasText: "Seguindo" }),
  ).toBeVisible({
    timeout: SLOW,
  });
  await open(other, titleUrl);
  await other
    .getByRole("button", { name: "Marcar como assistido" })
    .first()
    .click();
  await expect(
    other.getByRole("button", { name: /^Assistido/ }).first(),
  ).toBeVisible({ timeout: SLOW });
  await otherContext.close();

  await open(page, "/seguintes");
  const friends = page
    .getByRole("banner")
    .getByRole("button", { name: "Atividade dos amigos" })
    .locator("visible=true");
  await capture(
    page,
    "amigos",
    [page.getByRole("banner").locator("a:visible").first(), friends, bell],
    [friends],
    { keepFixed: true },
  );

  await open(page, "/configuracoes/privacidade");
  const shared = main
    .locator("section")
    .filter({ has: page.locator('[id^="share-"]') })
    .last();
  await capture(page, "compartilhar", [shared]);

  writeFileSync(
    "src/content/help-images.json",
    `${JSON.stringify(sizes, null, 2)}\n`,
  );
});
