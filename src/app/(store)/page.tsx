import { ProductCard } from "@/components/store/ProductCard";
import { colorTiles, sortTiles } from "@/lib/color-tiles";
import { ProductRail, RAIL_ITEM_CLASS } from "@/components/store/ProductRail";
import { calcDiscount, CATEGORY_OPTIONS } from "@/lib/utils";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import Link from "next/link";
import type { Product, ProductImage } from "@prisma/client";

export const revalidate = 30;

type ProductWithRelations = Product & { images: ProductImage[] };

async function getProducts() {
  try {
    const { prisma } = await import("@/lib/prisma");
    const products = await prisma.product.findMany({
      where: { status: { not: "INACTIVE" } },
      include: { images: { orderBy: { order: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
    return (products as ProductWithRelations[]).map((p) => ({
      ...p,
      originalPrice: Number(p.originalPrice),
      outletPrice: Number(p.outletPrice),
    }));
  } catch {
    return MOCK_PRODUCTS;
  }
}

export default async function HomePage() {
  const mapped = await getProducts();

  // Cada produto vira um card por cor (foto + preço da cor). Sem controle de
  // estoque: tudo que não está inativo aparece.
  const available = mapped.map((p) => ({ product: p, tiles: colorTiles(p) }));
  const maxDiscount = available
    .flatMap((x) => x.tiles)
    .reduce((max, t) => Math.max(max, calcDiscount(t.originalPrice, t.outletPrice)), 0);

  // Uma fileira por seção (na ordem de CATEGORY_OPTIONS). Produto com
  // categoria fora da lista cai em "Outros" pra não sumir da home.
  const tilesOf = (match: (category: string) => boolean) =>
    sortTiles(available.filter((x) => match(x.product.category)).flatMap((x) => x.tiles));
  const sections = CATEGORY_OPTIONS.map((cat) => ({
    title: cat,
    href: `/produtos?categoria=${encodeURIComponent(cat)}`,
    tiles: tilesOf((c) => c === cat),
  }));
  const others = tilesOf((c) => !CATEGORY_OPTIONS.includes(c));
  if (others.length > 0) sections.push({ title: "Outros", href: "/produtos", tiles: others });

  const filledSections = sections.filter((sec) => sec.tiles.length > 0);

  return (
    <div className="mx-auto max-w-7xl px-4">
      {/* Hero */}
      <section className="border-b border-gray-100 py-14 sm:py-24">
        <p className="text-[11px] sm:text-xs uppercase tracking-[0.3em] text-gray-500">Hearts Couro · Outlet</p>
        <h1 className="mt-4 font-heading text-6xl leading-[0.9] sm:text-8xl md:text-9xl text-gray-900">
          Black <span className="text-brand-500">Friday</span>
        </h1>
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-md text-sm sm:text-base text-gray-500">
            Couro legítimo com preço de outlet. Escolheu? É só tocar em comprar e fechar o pedido direto com a gente no WhatsApp.
          </p>
          {maxDiscount > 0 && (
            <p className="text-sm uppercase tracking-[0.2em] text-gray-700">
              Até <span className="font-semibold text-brand-500">{maxDiscount}% off</span>
            </p>
          )}
        </div>
      </section>

      {filledSections.map((sec, secIdx) => (
        <section key={sec.title} className="py-10 sm:py-14 border-b border-gray-100 last:border-b-0">
          <div className="mb-6 flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-2xl sm:text-3xl text-gray-900">{sec.title}</h2>
            <Link
              href={sec.href}
              className="text-xs uppercase tracking-[0.15em] text-gray-500 hover:text-gray-900 transition-colors whitespace-nowrap"
            >
              Ver tudo →
            </Link>
          </div>
          <ProductRail>
            {sec.tiles.map((t, i) => (
              <div key={t.id} className={RAIL_ITEM_CLASS}>
                <ProductCard product={t} eager={secIdx === 0 && i < 4} />
              </div>
            ))}
          </ProductRail>
        </section>
      ))}

      {filledSections.length === 0 && (
        <p className="py-24 text-center text-sm text-gray-500">Novidades chegando em breve.</p>
      )}

    </div>
  );
}
