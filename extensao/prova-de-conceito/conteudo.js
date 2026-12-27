// Prova de conceito (#226): lê o título que o próprio player mostra e o tempo
// do vídeo. Só lê o DOM: não clica, não injeta código na página, não chama a
// Netflix nem o Flomo.
(() => {
  const MAX_ITENS = 20;
  // Um item por endereço de reprodução visto nesta aba.
  const itens = new Map();

  const texto = (el) => el.textContent.trim().slice(0, 200);

  function partesDoTitulo() {
    const el = document.querySelector('[data-uia="video-title"]');
    if (!el) return null;
    const filhos = [...el.querySelectorAll("h4, span")].map(texto);
    return (filhos.length ? filhos : [texto(el)]).filter(Boolean);
  }

  // Ajuda a achar outro seletor se o de cima não existir mais.
  function pistas() {
    return [...document.querySelectorAll('[data-uia*="title"]')]
      .slice(0, 10)
      .map((el) => ({ uia: el.getAttribute("data-uia"), texto: texto(el) }));
  }

  function ler() {
    const id = location.pathname.match(/^\/watch\/(\d+)/)?.[1];
    const video = document.querySelector("video");
    if (!id || !video) return null;
    const item = itens.get(id) ?? {
      id,
      partes: null,
      leituras: 0,
      leiturasComTitulo: 0,
      pistas: [],
    };
    const partes = partesDoTitulo();
    item.leituras += 1;
    if (partes?.length) {
      item.leiturasComTitulo += 1;
      item.partes = partes;
    } else if (!item.partes) {
      item.pistas = pistas();
    }
    item.tempo = Math.round(video.currentTime);
    item.duracao = Math.round(video.duration) || null;
    itens.delete(id);
    itens.set(id, item);
    if (itens.size > MAX_ITENS) itens.delete(itens.keys().next().value);
    return item;
  }

  setInterval(ler, 1000);

  chrome.runtime.onMessage.addListener((mensagem, _remetente, responder) => {
    if (mensagem !== "relatorio") return;
    const atual = ler();
    responder({ atual: atual?.id ?? null, itens: [...itens.values()] });
  });
})();
