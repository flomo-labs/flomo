import { z } from "zod";

// A CSP barra `eval`. O Zod testa se pode usar antes de compilar um schema, e
// o navegador registra a tentativa como violação. `jitless` pula o teste.
z.config({ jitless: true });
