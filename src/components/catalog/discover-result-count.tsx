"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

type CountContext = {
  count: number | null;
  setCount: (count: number | null) => void;
};

const Ctx = createContext<CountContext>({ count: null, setCount: () => {} });

// Leva o total de resultados da grade (renderizada no servidor) até a folha de
// filtros do celular, que mostra "Ver N resultados" no rodapé. Envolve a barra
// e a grade; fora dele (ou sem grade) o total é null.
export function DiscoverCountProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState<number | null>(null);
  return <Ctx value={{ count, setCount }}>{children}</Ctx>;
}

// Não desenha nada: a grade o renderiza para informar o total dela.
export function DiscoverCountReporter({ count }: { count: number }) {
  const { setCount } = useContext(Ctx);
  useEffect(() => {
    setCount(count);
    return () => setCount(null);
  }, [count, setCount]);
  return null;
}

export function useDiscoverCount(): number | null {
  return useContext(Ctx).count;
}
