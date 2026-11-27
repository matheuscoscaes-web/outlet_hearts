import { notFound } from "next/navigation";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import ProductDetail from "./ProductDetail";
import { parseColorPrices } from "@/lib/color-prices";

export const revalidate = 0;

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

  try {
    const { prisma } = await import("@/lib/prisma");
    const dbProduct = await prisma.product.findUnique({
      where: { slug },
      include: { images: { orderBy: { order: "asc" } } },
    });
    if (dbProduct && dbProduct.status !== "INACTIVE") {
      product = {
        ...dbProduct,
        originalPrice: Number(dbProduct.originalPrice),
        outletPrice: Number(dbProduct.outletPrice),
        colorPrices: parseColorPrices(dbProduct.colorPrices),
      };
    }
  } catch {
    const mock = MOCK_PRODUCTS.find((p) => p.slug === slug);
    if (mock) product = mock;
  }

  if (!product) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <ProductDetail product={product} initialColor={cor ?? null} />
      </div>
    </div>
  );
}
