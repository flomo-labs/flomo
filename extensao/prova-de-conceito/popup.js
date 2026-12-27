const estado = document.getElementById("estado");
const copiar = document.getElementById("copiar");

function mostrar(...linhas) {
  estado.replaceChildren(
    ...linhas.map((linha) => {
      const p = document.createElement("p");
      p.textContent = linha;
      return p;
    }),
  );
}

const minutos = (s) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

async function carregar() {
  const [aba] = await chrome.tabs.query({ active: true, currentWindow: true });
  let relatorio;
  try {
    relatorio = await chrome.tabs.sendMessage(aba.id, "relatorio");
  } catch {
    mostrar(
      "Abra o Prime Video ou a Apple TV nesta aba e recarregue a página.",
    );
    return;
  }
  const atual = relatorio.itens.find((item) => item.chave === relatorio.atual);
  if (atual) {
    mostrar(
      atual.partes?.join(" · ") ??
        "Título não reconhecido. Copie o relatório assim mesmo.",
      `Tempo: ${minutos(atual.tempo)} de ${minutos(atual.duracao ?? 0)}`,
    );
  } else {
    mostrar("Nada tocando agora.");
  }
  if (!relatorio.itens.length) return;
  copiar.hidden = false;
  copiar.onclick = async () => {
    await navigator.clipboard.writeText(JSON.stringify(relatorio, null, 2));
    copiar.textContent = "Copiado";
  };
}

carregar();
