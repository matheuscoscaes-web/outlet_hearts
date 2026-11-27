import { notFound } from "next/navigation";
import { calcAvailable, calcProductAvailable } from "@/lib/utils";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import ProductDetail from "./ProductDetail";
import { parseColorPrices } from "@/lib/color-prices";

export const revalidate = 0;

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let product = null;

  try {
    const { prisma } = await import("@/lib/prisma");
    const dbProduct = await prisma.product.findUnique({
      where: { slug },
      include: { images: { orderBy: { order: "asc" } }, stock: true, variants: true },
    });
    if (dbProduct && dbProduct.status !== "INACTIVE") {
      product = {
        ...dbProduct,
        originalPrice: Number(dbProduct.originalPrice),
        outletPrice: Number(dbProduct.outletPrice),
        colorPrices: parseColorPrices(dbProduct.colorPrices),
        quantityAvailable: calcProductAvailable(dbProduct.stock, dbProduct.variants),
        variants: dbProduct.variants.map((v) => ({
          color: v.color,
          size: v.size,
          quantityAvailable: calcAvailable(v.quantityTotal, v.quantityReserved, v.quantitySold),
        })),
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
        <ProductDetail product={product} />
      </div>
    </div>
  );
}
