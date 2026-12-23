# Atribuições de terceiros

## TMDB (The Movie Database)

Dados de catálogo e imagens de filmes e séries vêm da API do [TMDB](https://www.themoviedb.org/).

> This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.

Texto exigido pelos [Termos da API](https://www.themoviedb.org/api-terms-of-use) (seção 3); o termo entre colchetes ("website") troca conforme o tipo de produto.

Regras que o Flomo segue:

- O logo do TMDB aparece na página Sobre/Créditos (`primary-short-blue.svg`), e só lá (no rodapé ficaria parecendo que o site é do TMDB), sempre menos destacado que a marca do Flomo e sem alterar cor ou proporção. Os arquivos ficam em `public/tmdb/`.
- O aviso acima aparece em Sobre (junto da logo do TMDB, no cartão de Créditos) e no menu de informações do cabeçalho (`SiteInfoMenuItems`); saiu do rodapé global por decisão do Renato (2026-12-08), já que Sobre o traz. Os Termos pedem destaque "na aplicação inteira": confirmar na revisão jurídica se isso basta.
- A chave da API é usada só no servidor.
- O catálogo não é redistribuído; o cache local guarda só os campos usados, com prazo de expiração (os Termos proíbem manter informação do TMDB em cache por mais de 6 meses).
- A API é gratuita para uso não comercial. Qualquer receita (anúncios, assinaturas) exige licença comercial do TMDB antes.

## TVmaze (previsto)

Quando o calendário de episódios usar o [TVmaze](https://www.tvmaze.com/), os dados dele (licença CC BY-SA 4.0) terão link de crédito e não serão expostos misturados numa API pública do Flomo.

## Fontes da imagem do story

`src/app/_story/fonts/` traz recortes estáticos de [Inter](https://github.com/rsms/inter) e [Archivo](https://github.com/Omnibus-Type/Archivo) (Expanded ExtraBold), gerados a partir dos arquivos variáveis do Google Fonts. As duas usam a SIL Open Font License 1.1, com o texto na mesma pasta.

Título ou nome com caracteres fora dessas fontes (japonês ou coreano, por exemplo) faz o gerador buscar a fonte no Google Fonts, enviando só os caracteres a desenhar.

## Código de terceiros

Nenhum trecho de código de terceiros copiado até agora. Se algum for copiado (por exemplo, do MediaTracker, licença MIT), registrar aqui o projeto, a licença e os arquivos afetados.

## JustWatch (onde assistir)

Os dados de "onde assistir" vêm do endpoint de watch providers do TMDB, que os recebe do [JustWatch](https://www.justwatch.com/). A atribuição é obrigatória: toda tela com essa lista mostra "Dados de onde assistir por JustWatch" (com link) e o link para a página do título no TMDB. O cache segue o mesmo limite do restante do catálogo (1 dia).
