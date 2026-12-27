# Prova de conceito da extensão (#226)

Pacote descartável para responder três perguntas antes de construir a extensão:

1. O título e o episódio podem ser lidos com os controles do player escondidos?
2. O nome mostrado basta para achar o título certo no catálogo?
3. A temporada e o episódio aparecem, e batem com a numeração do catálogo?

Só lê o que a página já mostra. Não envia dados, não pede permissões além de
rodar em `www.netflix.com`, `www.primevideo.com` e `tv.apple.com` e não vai para loja nenhuma.

## Como testar (Chrome ou Edge)

1. Extrair o pacote numa pasta.
2. Abrir `chrome://extensions` (ou `edge://extensions`) e ligar o modo do desenvolvedor.
3. Usar "Carregar sem compactação" e escolher a pasta.
4. Abrir `www.primevideo.com` ou `tv.apple.com` (ou a Netflix), ou recarregar a aba já aberta.
5. Tocar um episódio de série e um filme, cerca de um minuto cada, movendo o mouse uma vez e depois deixando os controles sumirem.
6. Clicar no ícone da extensão e em "Copiar relatório". O relatório traz os nomes do que foi tocado na aba.

Depois do teste, remover a extensão.

## Resultado no Prime Video

- Filme e episódio foram lidos numa conta real: título, temporada, episódio, tempo e duração.
- Título e episódio só existem na página com os controles à vista.
- Na troca automática, o endereço não muda. A duração e o tempo mostram que começou outro vídeo, mas o número do episódio só aparece quando os controles voltam.

Para a extensão de verdade: guardar o último título lido, tratar outra duração ou o tempo voltando ao início como outro vídeo, sugerir o episódio seguinte e sempre confirmar antes de marcar.

A Apple TV não foi testada.
