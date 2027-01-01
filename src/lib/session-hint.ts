// Lembrete de que este aparelho está com uma conta aberta, só para o desenho do
// cabeçalho enquanto a sessão carrega. Não vale como autenticação: o cookie de
// sessão é `httpOnly` e quem decide é sempre o servidor.
export const SESSION_HINT_STORAGE_KEY = "flomo-signed-in";

// Roda no <head> antes da primeira pintura: marca <html data-signed-in>.
export const SESSION_HINT_INIT_SCRIPT =
  '(function(){try{if(localStorage.getItem("flomo-signed-in")==="1")document.documentElement.setAttribute("data-signed-in","")}catch(e){}})()';
