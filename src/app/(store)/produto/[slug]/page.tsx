import { notFound } from "next/navigation";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import ProductDetail, { type NextProduct } from "./ProductDetail";
import { parseColorPrices } from "@/lib/color-prices";
import { buildSections, nextProductTile } from "@/lib/showcase";

export const revalidate = 0;

// Ordem estável das fotos: a escolhida no admin e, no empate (fotos antigas
// salvas todas com order 0), a mais antiga primeiro.
const IMAGE_ORDER = [{ order: "asc" as const }, { createdAt: "asc" as const }];

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ cor?: string }>;
}) {
  const { slug } = await params;
  const { cor } = await searchParams;

  let product = null;
  let next: NextProduct | null = null;

  try {
    const { prisma } = await import("@/lib/prisma");
    const dbProduct = await prisma.product.findUnique({
      where: { slug },
      include: { images: { orderBy: IMAGE_ORDER } },
    });
    if (dbProduct && dbProduct.status !== "INACTIVE") {
      product = {
        ...dbProduct,
        originalPrice: Number(dbProduct.originalPrice),
        outletPrice: Number(dbProduct.outletPrice),
        colorPrices: parseColorPrices(dbProduct.colorPrices),
      };

      // Próximo produto da vitrine, pra quem arrasta as fotos até o fim.
      const all = await prisma.product.findMany({
        where: { status: { not: "INACTIVE" } },
        include: { images: { orderBy: IMAGE_ORDER } },
        orderBy: { createdAt: "desc" },
      });
      const tile = nextProductTile(
        buildSections(
          all.map((p) => ({ ...p, originalPrice: Number(p.originalPrice), outletPrice: Number(p.outletPrice) }))
        ),
        dbProduct.id
      );
      if (tile) {
        next = { href: tile.href, name: tile.name, color: tile.color, imageUrl: tile.images[0]?.url ?? null };
      }
    }
  } catch {
    const mock = MOCK_PRODUCTS.find((p) => p.slug === slug);
    if (mock) product = mock;
  }

  if (!product) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <ProductDetail key={`${product.id}-${cor ?? ""}`} product={product} initialColor={cor ?? null} next={next} />
      </div>
    </div>
  );
}
