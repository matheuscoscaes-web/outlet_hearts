"use client";

import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { formatCurrency, calcDiscount } from "@/lib/utils";

interface Product {
  id: string;
  name: string;
  slug: string;
  outletPrice: number;
  originalPrice: number;
  priceVaries?: boolean;
  condition: string;
  quantityAvailable: number;
  stock?: { quantityTotal: number; quantityReserved: number; quantitySold: number } | null;
  images: { url: string; altText?: string | null }[];
  status: string;
}

export function ProductCard({ product }: { product: Product }) {
  const discount = calcDiscount(product.originalPrice, product.outletPrice);
  const image = product.images[0];
  const isSoldOut = product.status === "SOLD_OUT" || product.quantityAvailable === 0;
  const isLastUnits = !isSoldOut && product.quantityAvailable <= 3;
  const totalReserved = product.stock?.quantityReserved ?? 0;
  const isAllReserved =
    !isSoldOut &&
    product.quantityAvailable === 0 &&
    totalReserved > 0;

  return (
    <div className="group relative flex flex-col rounded-xl border border-gray-200 bg-white overflow-hidden transition-all hover:border-brand-500 hover:-translate-y-0.5 hover:shadow-[0_8px_30px_-8px_rgba(255,221,0,0.35)]">
      {/* Badges */}
      <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
        {discount > 0 && (
          <span className="bf-tag bg-red-500 pl-2 pr-3 py-1 font-heading text-sm sm:text-base leading-none text-black">
            -{discount}%
          </span>
        )}
        {isLastUnits && <Badge variant="warning">⚡ Últimas unidades</Badge>}
        {isAllReserved && <Badge variant="reserved">⏳ Reservado</Badge>}
      </div>

      {/* Imagem */}
      <Link href={`/produto/${product.slug}`} className="relative block aspect-square overflow-hidden bg-gray-100">
        {image ? (
          <Image
            src={image.url}
            alt={image.altText ?? product.name}
            fill
            className={`object-cover transition-transform duration-300 group-hover:scale-105 ${isSoldOut ? "grayscale opacity-60" : ""}`}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-gray-300 text-4xl">📦</div>
        )}
        {isSoldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <span className="rounded bg-black/80 px-3 py-1 font-heading text-sm tracking-wider text-gray-900">ESGOTADO</span>
          </div>
        )}
      </Link>

      {/* Info */}
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Link href={`/produto/${product.slug}`}>
          <h3 className="text-sm font-semibold text-gray-800 line-clamp-2 hover:text-brand-500 transition-colors min-h-[2.5em]">
            {product.name}
          </h3>
        </Link>
        <div className="flex flex-col">
          <span className="text-xs text-gray-400 line-through">de {formatCurrency(product.originalPrice)}</span>
          <span className="text-xl font-extrabold text-brand-500 tabular-nums leading-tight">
            {product.priceVaries && <span className="text-xs font-medium text-gray-500">a partir de </span>}
            {formatCurrency(product.outletPrice)}
          </span>
        </div>
        {!isSoldOut && (
          <p className="text-xs text-gray-500">
            {product.quantityAvailable} {product.quantityAvailable === 1 ? "unidade" : "unidades"} disponíveis
          </p>
        )}
        <Link href={`/produto/${product.slug}`} className="mt-auto pt-1">
          <Button
            className="w-full font-heading uppercase tracking-wider"
            disabled={isSoldOut}
            variant={isSoldOut ? "secondary" : "primary"}
          >
            {isSoldOut ? "Esgotado" : "Comprar agora"}
          </Button>
        </Link>
      </div>
    </div>
  );
}
