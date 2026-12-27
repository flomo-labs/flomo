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
      "Recarregue a página (F5) no Prime Video ou na Apple TV e clique de novo.",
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
  } else if (relatorio.erro) {
    mostrar("Erro na leitura. Copie o relatório e envie.");
  } else {
    mostrar("Nada tocando agora. Dê play num título.");
  }
  if (!relatorio.itens.length && !relatorio.erro) return;
  copiar.hidden = false;
  copiar.onclick = async () => {
    await navigator.clipboard.writeText(JSON.stringify(relatorio, null, 2));
    copiar.textContent = "Copiado";
  };
}

carregar();
