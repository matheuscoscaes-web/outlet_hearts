"use client";

import Image from "next/image";
import Link from "next/link";
import { formatCurrency, calcDiscount } from "@/lib/utils";

interface Product {
  id: string;
  name: string;
  slug: string;
  outletPrice: number;
  originalPrice: number;
  priceVaries?: boolean;
  href?: string;
  color?: string | null;
  images: { url: string; altText?: string | null }[];
}

// Sem controle de estoque: o card nunca mostra "esgotado"/"últimas unidades".
export function ProductCard({ product, eager = false }: { product: Product; eager?: boolean }) {
  const discount = calcDiscount(product.originalPrice, product.outletPrice);
  const image = product.images[0];

  return (
    <Link href={product.href ?? `/produto/${product.slug}`} className="group flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-gray-100">
        {image ? (
          <Image
            src={image.url}
            alt={image.altText ?? product.name}
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            // Card ocupa ~44% da tela no celular, ~31% no tablet e no máximo ~300px no desktop.
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 32vw, 300px"
            // Cards que já aparecem na primeira tela carregam na hora; o resto, sob demanda.
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : "auto"}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-gray-300 text-4xl">📦</div>
        )}

        {discount > 0 && (
          <span className="absolute left-2 top-2 rounded-sm bg-brand-500 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-black">
            -{discount}%
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-1">
        <h3 className="text-sm text-gray-700 line-clamp-1 group-hover:text-gray-900 transition-colors">
          {product.name}
        </h3>
        {product.color && (
          <p className="-mt-0.5 text-xs uppercase tracking-[0.12em] text-gray-500 line-clamp-1">{product.color}</p>
        )}
        <div className="flex items-baseline gap-2">
          <span className="text-base font-semibold text-gray-900 tabular-nums">
            {product.priceVaries && <span className="text-xs font-normal text-gray-500">a partir de </span>}
            {formatCurrency(product.outletPrice)}
          </span>
          {product.originalPrice > product.outletPrice && (
            <span className="text-xs text-gray-400 line-through tabular-nums">{formatCurrency(product.originalPrice)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
