// Prova de conceito (#226): lê o título que o próprio player mostra e o tempo
// do vídeo. Só lê o DOM: não clica, não injeta código na página, não chama o
// serviço de streaming nem o Flomo.
(() => {
  const MAX_ITENS = 20;
  // Onde cada serviço costuma mostrar o título. Sem acerto, as pistas do
  // relatório servem para achar o seletor certo.
  const SELETORES = {
    "www.netflix.com": '[data-uia="video-title"]',
    "www.primevideo.com":
      ".atvwebplayersdk-title-text, .atvwebplayersdk-episode-info",
    "tv.apple.com": null,
  };
  const itens = new Map();
  // Último item com título em cada endereço, para quando os controles somem.
  const porEndereco = new Map();

  const texto = (el) =>
    el.textContent.trim().replace(/\s+/g, " ").slice(0, 200);

  // querySelectorAll que entra também nos componentes com shadow DOM.
  function todos(seletor, raiz = document, achados = []) {
    achados.push(...raiz.querySelectorAll(seletor));
    for (const el of raiz.querySelectorAll("*")) {
      // A API só aceita elementos HTML: com um SVG ela lança erro.
      if (!(el instanceof HTMLElement)) continue;
      const sombra = chrome.dom?.openOrClosedShadowRoot(el) ?? el.shadowRoot;
      if (sombra) todos(seletor, sombra, achados);
    }
    return achados;
  }

  // O maior vídeo com mais de um minuto, para não pegar prévias em miniatura.
  function videoPrincipal() {
    const area = (v) => v.clientWidth * v.clientHeight;
    return todos("video")
      .filter((v) => v.duration > 60 && v.currentTime > 0)
      .sort(
        (a, b) => Number(a.paused) - Number(b.paused) || area(b) - area(a),
      )[0];
  }

  function partesDoTitulo() {
    const seletor = SELETORES[location.hostname];
    if (!seletor) return [];
    const partes = todos(seletor).flatMap((el) => {
      const filhos = [...el.querySelectorAll("h4, span")].map(texto);
      return filhos.length ? filhos : [texto(el)];
    });
    return partes.filter(Boolean);
  }

  function pistas() {
    const seletor =
      '[data-uia*="title" i], [data-testid*="title" i], [class*="title" i], [class*="episode" i], h1, h2';
    const vistas = new Map();
    for (const el of todos(seletor)) {
      const valor = texto(el);
      if (!valor || vistas.has(valor)) continue;
      const onde =
        el.getAttribute("data-uia") ??
        el.getAttribute("data-testid") ??
        `${el.localName}.${el.getAttribute("class") ?? ""}`.slice(0, 80);
      vistas.set(valor, { onde, texto: valor });
      if (vistas.size === 25) break;
    }
    return [...vistas.values()];
  }

  // Textos curtos do player e o que parecer temporada ou episódio, para achar
  // onde o serviço mostra o número do episódio.
  const EPISODIO =
    /temporada|epis[oó]dio|season|episode|\b[TSE]\.?\s?\d+|\bEp\.?\s?\d+/i;

  function textosDoPlayer() {
    const achados = [];
    for (const el of todos("body *")) {
      if (el.childElementCount || !(el instanceof HTMLElement)) continue;
      if (["SCRIPT", "STYLE", "NOSCRIPT"].includes(el.tagName)) continue;
      const valor = texto(el);
      if (!valor || valor.length > 120 || !el.getClientRects().length) continue;
      const classe = el.getAttribute("class") ?? "";
      const noPlayer =
        /atvwebplayersdk|player/i.test(classe) && !/caption/i.test(classe);
      if (!noPlayer && !EPISODIO.test(valor)) continue;
      achados.push({
        onde: `${el.localName}.${classe}`.slice(0, 80),
        texto: valor,
      });
    }
    return achados;
  }

  function ler() {
    const video = videoPrincipal();
    if (!video) return null;
    const endereco = location.hostname + location.pathname;
    const partes = partesDoTitulo();
    const duracao = Math.round(video.duration) || null;
    // Outra duração no mesmo endereço é outro vídeo (o episódio seguinte), e
    // não pode herdar o título do anterior.
    const anterior = itens.get(porEndereco.get(endereco));
    const mesmoVideo = anterior?.duracao === duracao;
    const chave = partes.length
      ? `${endereco} ${partes.join("|")}`
      : mesmoVideo
        ? anterior.chave
        : `${endereco} ${duracao}`;
    if (partes.length) porEndereco.set(endereco, chave);
    const item = itens.get(chave) ?? {
      chave,
      site: location.hostname,
      partes: null,
      leituras: 0,
      leiturasComTitulo: 0,
      pistas: [],
      player: [],
    };
    item.leituras += 1;
    const conhecidos = new Set(item.player.map((p) => p.texto));
    // Só onde ainda não se sabe o seletor do título.
    const achados = SELETORES[location.hostname] ? [] : textosDoPlayer();
    for (const achado of achados) {
      if (item.player.length >= 40) break;
      // O relógio do player muda a cada leitura e não interessa.
      if (conhecidos.has(achado.texto) || /^[\d:\s/]+$/.test(achado.texto))
        continue;
      conhecidos.add(achado.texto);
      item.player.push(achado);
    }
    if (partes.length) {
      item.leiturasComTitulo += 1;
      item.partes = partes;
    } else if (!item.partes && item.leituras % 5 === 1) {
      const novas = pistas();
      if (novas.length) item.pistas = novas;
    }
    item.aba = document.title.slice(0, 200);
    item.tempo = Math.round(video.currentTime);
    item.duracao = duracao;
    itens.delete(chave);
    itens.set(chave, item);
    if (itens.size > MAX_ITENS) itens.delete(itens.keys().next().value);
    return item;
  }

  setInterval(ler, 2000);

  chrome.runtime.onMessage.addListener((mensagem, _remetente, responder) => {
    if (mensagem !== "relatorio") return;
    let atual = null;
    let erro = null;
    try {
      atual = ler();
    } catch (e) {
      erro = String(e);
    }
    responder({
      atual: atual?.chave ?? null,
      erro,
      itens: [...itens.values()],
    });
  });
})();
