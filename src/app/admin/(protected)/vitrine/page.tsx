import { prisma } from "@/lib/prisma";
import { colorTiles, sortTiles } from "@/lib/color-tiles";
import { CATEGORY_OPTIONS, formatCurrency } from "@/lib/utils";
import { ShowcaseOrganizer, type OrganizerSection } from "@/components/admin/ShowcaseOrganizer";

export const dynamic = "force-dynamic";

export default async function ShowcasePage() {
  const products = await prisma.product.findMany({
    where: { status: { not: "INACTIVE" } },
    include: { images: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] } },
    orderBy: { createdAt: "desc" },
  });

  const mapped = products.map((p) => ({
    ...p,
    originalPrice: Number(p.originalPrice),
    outletPrice: Number(p.outletPrice),
    tiles: colorTiles({ ...p, originalPrice: Number(p.originalPrice), outletPrice: Number(p.outletPrice) }),
  }));

  // Mesma montagem da home: uma seção por categoria, "Outros" pro resto.
  const toItems = (match: (category: string) => boolean) =>
    sortTiles(mapped.filter((p) => match(p.category)).flatMap((p) => p.tiles)).map((t) => ({
      id: t.id,
      productId: t.productId,
      key: t.orderKey,
      name: t.name,
      color: t.color,
      price: formatCurrency(t.outletPrice),
      imageUrl: t.images[0]?.url ?? null,
    }));

  const sections: OrganizerSection[] = CATEGORY_OPTIONS.map((cat) => ({
    title: cat,
    items: toItems((c) => c === cat),
  }));
  const others = toItems((c) => !CATEGORY_OPTIONS.includes(c));
  if (others.length > 0) sections.push({ title: "Outros", items: others });

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-gray-900">Organizar vitrine</h1>
      <p className="mt-1 mb-6 text-sm text-gray-500">
        Escolha a ordem dos cards em cada seção da loja. O primeiro da lista é o primeiro da fileira.
        Produtos ou cores novos entram no fim até você organizar.
      </p>
      <ShowcaseOrganizer sections={sections} />
    </div>
  );
}
