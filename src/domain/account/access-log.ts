// Registros de acesso (#90, Marco Civil, art. 15): IP, data e hora de quem
// está logado, guardados por 6 meses. O prazo é aplicado pelo banco.
export interface AccessLogRepository {
  // Uma linha por pessoa, IP e hora. Só grava para a pessoa da sessão.
  record(ip: string): Promise<void>;
}
