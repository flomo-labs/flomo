// Dia do servidor, AAAA-MM-DD (a regra de idade e a data futura usam ele).
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
