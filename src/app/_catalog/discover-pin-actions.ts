"use server";

import { cookies } from "next/headers";
import { DISCOVER_PIN_COOKIE } from "./discover-pin";

// Guarda neste aparelho se os filtros do Descobrir ficam fixados.
export async function setDiscoverFiltersPinned(pinned: boolean) {
  const store = await cookies();
  store.set(DISCOVER_PIN_COOKIE, pinned ? "1" : "0", {
    path: "/descobrir",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}
