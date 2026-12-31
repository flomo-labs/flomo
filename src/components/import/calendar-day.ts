// Dia (AAAA-MM-DD) no fuso do aparelho ou do servidor, para o `LocalDate`.
export function calendarDay(value: Date): string {
  const d = new Date(value);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${String(d.getDate()).padStart(2, "0")}`;
}
