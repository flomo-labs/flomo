import Link from "next/link";
import { LocalDate } from "@/components/local-date";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { ListRow } from "@/components/ui/list-row";
import type { ImportServiceState } from "@/domain/import/service-state";
import type { ImportSourceId } from "@/lib/import/detect";
import { calendarDay } from "./calendar-day";
import { SERVICE_IDS, SOURCE_LABELS } from "./import-sources";

function StateText({ state }: { state: ImportServiceState }) {
  switch (state.kind) {
    case "never":
      return "Nunca importado";
    case "running":
      return "Importando agora";
    case "pending":
      return "Importação com pendências";
    case "interrupted":
      return "Importação interrompida";
    case "undone":
      return "Importação desfeita";
    case "imported":
      return (
        <>
          Importado em <LocalDate value={calendarDay(state.at)} />
        </>
      );
  }
}

// Lista de serviços de importação (#792): cada linha mostra a situação e leva
// à tela do serviço.
export function ImportServiceList({
  states,
}: {
  states: Record<ImportSourceId, ImportServiceState>;
}) {
  return (
    <SettingsRows>
      {SERVICE_IDS.map((id) => (
        <SettingsRow key={id} className="py-1">
          <ListRow
            render={<Link href={`/configuracoes/importar/${id}`} />}
            title={SOURCE_LABELS[id]}
            description={<StateText state={states[id]} />}
            chevron
            className="-mx-2 w-[calc(100%+1rem)] rounded-field px-2 py-2"
          />
        </SettingsRow>
      ))}
    </SettingsRows>
  );
}
