"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SESSION_HINT_STORAGE_KEY } from "@/lib/session-hint";
import { NAV_ICONS } from "./nav-icons";
import { isNavItemActive, type NavItem } from "./nav-items";
import { NavPillItem } from "./nav-pill-item";

type Box = { left: number; width: number; visible: boolean };

// Itens da pílula do desktop com o indicador deslizante (#570). Aqui os itens
// têm larguras diferentes (rótulo só de `lg` em diante), então o indicador
// mede o item ativo (e de novo ao redimensionar) e se move por `transform`
// (`translateX`), com a largura acompanhando. Até medir (SSR e primeira
// pintura) o próprio item desenha o fundo, igual ao indicador; a primeira
// medida não anima, só as trocas seguintes.
export function HeaderNavItems({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const activeIndex = items.findIndex((item) =>
    isNavItemActive(item, pathname),
  );
  const listRef = useRef<HTMLUListElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [animate, setAnimate] = useState(false);

  // Guarda se há conta aberta, para o próximo carregamento já desenhar o menu
  // completo (o visitante só tem o Descobrir).
  const signedIn = items.length > 1;
  useEffect(() => {
    try {
      localStorage.setItem(SESSION_HINT_STORAGE_KEY, signedIn ? "1" : "0");
    } catch {}
    document.documentElement.toggleAttribute("data-signed-in", signedIn);
  }, [signedIn]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      // filho 0 é o indicador. Sem aba ativa (ex.: Perfil) ele encolhe até a
      // borda direita do último item e some, como se fosse para o Perfil.
      const kids = Array.from(list.children).slice(1) as HTMLElement[];
      const li = activeIndex < 0 ? undefined : kids[activeIndex];
      const last = kids[kids.length - 1];
      if (li)
        setBox({ left: li.offsetLeft, width: li.offsetWidth, visible: true });
      else if (last)
        setBox({
          left: last.offsetLeft + last.offsetWidth,
          width: 0,
          visible: false,
        });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeIndex]);

  // Liga a transição só depois da primeira medida.
  useLayoutEffect(() => {
    if (box) {
      const id = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(id);
    }
  }, [box]);

  const measured = box !== null;
  return (
    <ul ref={listRef} className="relative flex items-stretch">
      <li
        aria-hidden
        className={
          "absolute inset-y-0 left-0 rounded-full bg-nav-active" +
          (animate
            ? " transition-[transform,width,opacity] duration-slow ease-standard"
            : "")
        }
        style={{
          width: box?.width ?? 0,
          transform: `translateX(${box?.left ?? 0}px)`,
          opacity: box?.visible ? 1 : 0,
        }}
      />
      {items.map((item, index) => (
        <li key={item.href} className="flex">
          <NavPillItem
            item={item}
            icons={NAV_ICONS}
            layout="inline"
            active={index === activeIndex}
            ownHighlight={!measured}
          />
        </li>
      ))}
    </ul>
  );
}
