import { SettingsRow, SettingsRows } from "@/components/settings-rows";

export type FixedSettingsItem = { key: string; label: string; hint: string };

// Itens que não se desligam: o texto de estado no lugar do interruptor, sem
// controle desabilitado (#827).
export function FixedSettingsRows({
  items,
  status,
}: {
  items: FixedSettingsItem[];
  status: string;
}) {
  return (
    <SettingsRows>
      {items.map(({ key, label, hint }) => (
        <SettingsRow key={key}>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="font-medium">{label}</p>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </div>
          <span className="text-sm text-muted-foreground">{status}</span>
        </SettingsRow>
      ))}
    </SettingsRows>
  );
}
