import { after } from "next/server";
import { withUser, type JwtClaims } from "@/infra/db/client";
import { importMetrics } from "@/infra/db/schema";

// Mede o custo de cada chamada da importação (#656): CPU do processo, tempo
// total e itens do lote. Só números, sem dados do arquivo. Cada medição vira
// uma linha em `import_metrics`, gravada depois da resposta (`after`), para não
// atrasar a pessoa. A CPU é a do processo no período; com chamadas
// simultâneas na mesma instância ela se soma, então vale pela média de muitas
// chamadas. Medir nunca pode derrubar a importação.
export type ImportAction = "match" | "preview" | "apply";

export async function measureImportAction<T>(
  claims: JwtClaims | null,
  action: ImportAction,
  items: number,
  run: () => Promise<T>,
): Promise<T> {
  const cpuStart = process.cpuUsage();
  const wallStart = Date.now();
  try {
    return await run();
  } finally {
    if (claims) {
      const cpu = process.cpuUsage(cpuStart);
      const cpuMs = Math.round((cpu.user + cpu.system) / 1000);
      const wallMs = Date.now() - wallStart;
      try {
        after(async () => {
          try {
            await withUser(claims, (tx) =>
              tx
                .insert(importMetrics)
                .values({ userId: claims.sub, action, items, cpuMs, wallMs }),
            );
          } catch (error) {
            console.error("Falha ao gravar a medição da importação:", error);
          }
        });
      } catch {
        // Fora de uma requisição (testes): sem medição.
      }
    }
  }
}
