"use server";

import { cookies } from "next/headers";
import { IMPORTED_COOKIE } from "./queries";

// Guarda a escolha do interruptor "Incluir importados" neste aparelho.
export async function setIncludeImported(include: boolean) {
  const store = await cookies();
  store.set(IMPORTED_COOKIE, include ? "1" : "0", {
    path: "/estatisticas",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}
