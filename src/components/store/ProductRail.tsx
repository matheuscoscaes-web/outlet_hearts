"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Fileira horizontal que o cliente arrasta pro lado (no celular, com o dedo;
// no computador, com as setas ou o trackpad). Cada filho vira um "slide".
export function ProductRail({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  function scrollBy(direction: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: "smooth" });
  }

  return (
    <div className="relative group/rail">
      <div
        ref={ref}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 scrollbar-hide sm:gap-5"
      >
        {children}
      </div>
      <button
        type="button"
        onClick={() => scrollBy(-1)}
        aria-label="Ver anteriores"
        className="absolute left-0 top-[40%] -translate-x-1/2 -translate-y-1/2 hidden md:flex h-10 w-10 items-center justify-center rounded-full border border-gray-300 bg-black/80 text-gray-900 opacity-0 transition-opacity group-hover/rail:opacity-100 hover:border-gray-500"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(1)}
        aria-label="Ver próximos"
        className="absolute right-0 top-[40%] translate-x-1/2 -translate-y-1/2 hidden md:flex h-10 w-10 items-center justify-center rounded-full border border-gray-300 bg-black/80 text-gray-900 opacity-0 transition-opacity group-hover/rail:opacity-100 hover:border-gray-500"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

// Largura de cada card dentro da fileira: ~2 por tela no celular, 3 no tablet,
// 4 no computador, sempre deixando o próximo "espiando" pra indicar que rola.
export const RAIL_ITEM_CLASS = "w-[44%] shrink-0 snap-start sm:w-[31%] lg:w-[23%]";
