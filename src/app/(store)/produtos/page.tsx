import Link from "next/link";
import { colorTiles, sortTiles } from "@/lib/color-tiles";
import { ProductCard } from "@/components/store/ProductCard";
import { CATEGORY_OPTIONS } from "@/lib/utils";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import type { Product, ProductImage } from "@prisma/client";

export const revalidate = 30;

type ProductWithRelations = Product & { images: ProductImage[] };

async function getProducts(categoria?: string) {
  try {
    const { prisma } = await import("@/lib/prisma");
    const products = await prisma.product.findMany({
      where: {
        status: { not: "INACTIVE" },
        ...(categoria ? { category: categoria } : {}),
      },
      include: { images: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] } },
      orderBy: { createdAt: "desc" },
    });
    return (products as ProductWithRelations[]).map((p) => ({
      ...p,
      originalPrice: Number(p.originalPrice),
      outletPrice: Number(p.outletPrice),
    }));
  } catch {
    return categoria
      ? MOCK_PRODUCTS.filter((p) => p.category === categoria)
      : MOCK_PRODUCTS;
  }
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string }>;
}) {
  const { categoria } = await searchParams;
  const mapped = await getProducts(categoria);
  // Um card por cor (sem controle de estoque, toda cor aparece).
  // Numa seção, segue a ordem escolhida em Admin → Vitrine.
  const allTiles = mapped.flatMap((p) => colorTiles(p));
  const tiles = categoria ? sortTiles(allTiles) : allTiles;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="font-heading text-4xl sm:text-5xl text-gray-900 mb-2">{categoria ?? "Todos os produtos"}</h1>
      <p className="text-gray-500 mb-5 sm:mb-6 text-sm">{tiles.length} {tiles.length === 1 ? "opção" : "opções"}</p>

      <div className="mb-6 -mx-4 flex gap-2 overflow-x-auto scrollbar-hide px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        <Link
          href="/produtos"
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs uppercase tracking-[0.12em] border transition-colors active:scale-[0.97] ${!categoria ? "bg-gray-900 text-black border-gray-900" : "border-gray-200 text-gray-600 hover:border-gray-500"}`}
        >
          Todos
        </Link>
        {CATEGORY_OPTIONS.map((cat) => (
          <Link
            key={cat}
            href={`/produtos?categoria=${encodeURIComponent(cat)}`}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs uppercase tracking-[0.12em] border transition-colors active:scale-[0.97] ${categoria === cat ? "bg-gray-900 text-black border-gray-900" : "border-gray-200 text-gray-600 hover:border-gray-500"}`}
          >
            {cat}
          </Link>
        ))}
      </div>

      {tiles.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 sm:grid-cols-3 lg:grid-cols-4">
          {tiles.map((t, i) => (
            <ProductCard key={t.id} product={t} eager={i < 4} />
          ))}
        </div>
      ) : (
        <div className="py-24 text-center text-gray-500">
          <p className="text-4xl mb-3">🔍</p>
          <p className="font-medium">Nenhum produto nessa categoria no momento.</p>
        </div>
      )}
    </div>
  );
}
