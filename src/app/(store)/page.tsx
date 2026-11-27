import { ProductCard } from "@/components/store/ProductCard";
import { displayPrice } from "@/lib/color-prices";
import { calcProductAvailable, calcDiscount, CATEGORY_OPTIONS } from "@/lib/utils";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import Link from "next/link";
import { Timer, ShieldCheck, Flame } from "lucide-react";
import type { Product, ProductImage, Stock, ProductVariant } from "@prisma/client";

export const revalidate = 30;

type ProductWithRelations = Product & {
  images: ProductImage[];
  stock: Stock | null;
  variants: ProductVariant[];
};

async function getProducts() {
  try {
    const { prisma } = await import("@/lib/prisma");
    const products = await prisma.product.findMany({
      where: { status: { not: "INACTIVE" } },
      include: { images: { orderBy: { order: "asc" } }, stock: true, variants: true },
      orderBy: { createdAt: "desc" },
    });
    return (products as ProductWithRelations[]).map((p) => ({
      ...p,
      ...displayPrice(p),
      quantityAvailable: calcProductAvailable(p.stock, p.variants),
    }));
  } catch {
    return MOCK_PRODUCTS;
  }
}

export default async function HomePage() {
  const mapped = await getProducts();
  const available = mapped.filter((p) => p.status !== "SOLD_OUT");
  const soldOut = mapped.filter((p) => p.status === "SOLD_OUT");
  const maxDiscount = available.reduce(
    (max, p) => Math.max(max, calcDiscount(p.originalPrice, p.outletPrice)),
    0
  );

  // Uma vitrine por seção (na ordem de CATEGORY_OPTIONS). Produto com
  // categoria fora da lista cai em "Outros" pra não sumir da home.
  const sections = CATEGORY_OPTIONS.map((cat) => ({
    title: cat,
    href: `/produtos?categoria=${encodeURIComponent(cat)}`,
    products: available.filter((p) => p.category === cat),
  }));
  const others = available.filter((p) => !CATEGORY_OPTIONS.includes(p.category));
  if (others.length > 0) sections.push({ title: "Outros", href: "/produtos", products: others });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      {/* Hero */}
      <div className="relative mb-6 sm:mb-8 overflow-hidden rounded-2xl border border-gray-200 bg-black px-5 py-8 sm:px-10 sm:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-red-500/20 blur-3xl"
        />
        <span className="relative inline-flex items-center gap-1.5 rounded bg-red-500 px-2.5 py-1 font-heading text-xs uppercase tracking-wider text-black">
          <Flame className="h-3.5 w-3.5" />
          Só enquanto durar o estoque
        </span>
        <h1 className="relative mt-4 font-heading text-6xl leading-[0.9] sm:text-8xl md:text-9xl text-gray-900">
          Black
          <br />
          <span className="text-brand-500">Friday</span>
        </h1>
        {maxDiscount > 0 && (
          <p className="relative mt-4 font-heading text-2xl sm:text-4xl text-gray-900">
            Até <span className="bg-brand-500 px-2 text-black">{maxDiscount}% off</span>
          </p>
        )}
        <p className="relative mt-4 max-w-xl text-gray-600 text-base sm:text-lg">
          Peças de couro legítimo com preço de outlet. Quem chegar primeiro leva: seu item fica reservado por 15 minutos no checkout.
        </p>
        <div className="relative mt-6 flex flex-wrap gap-2 text-sm text-gray-700">
          <span className="inline-flex items-center gap-1.5 rounded border border-gray-300 px-3 py-1.5">
            <Flame className="h-3.5 w-3.5 text-brand-500" /> {available.length} {available.length === 1 ? "produto disponível" : "produtos disponíveis"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded border border-gray-300 px-3 py-1.5">
            <Timer className="h-3.5 w-3.5 text-brand-500" /> Reserva de 15 minutos
          </span>
          <span className="inline-flex items-center gap-1.5 rounded border border-gray-300 px-3 py-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-500" /> Pagamento seguro
          </span>
        </div>
      </div>

      {/* Atalhos das seções */}
      <nav className="mb-10 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3" aria-label="Seções">
        {sections.map((sec) => (
          <a
            key={sec.title}
            href={`#secao-${encodeURIComponent(sec.title)}`}
            className="group flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3 transition-colors hover:border-brand-500"
          >
            <span className="font-heading text-base sm:text-lg text-gray-900 group-hover:text-brand-500 transition-colors">
              {sec.title}
            </span>
            <span className="text-xs text-gray-500 tabular-nums">{sec.products.length}</span>
          </a>
        ))}
      </nav>

      {sections.map((sec) => (
        <section key={sec.title} id={`secao-${encodeURIComponent(sec.title)}`} className="mb-12 scroll-mt-32">
          <div className="mb-4 flex items-end justify-between gap-3 border-b-2 border-brand-500 pb-2">
            <h2 className="font-heading text-3xl sm:text-4xl text-gray-900">{sec.title}</h2>
            {sec.products.length > 0 && (
              <Link href={sec.href} className="text-sm font-semibold text-brand-500 hover:underline whitespace-nowrap">
                Ver todos →
              </Link>
            )}
          </div>
          {sec.products.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {sec.products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-gray-300 py-8 text-center text-sm text-gray-500">
              Novidades chegando em breve.
            </p>
          )}
        </section>
      ))}

      {soldOut.length > 0 && (
        <section className="mt-10 sm:mt-12">
          <h2 className="font-heading mb-4 text-2xl text-gray-400">Esgotados</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 lg:grid-cols-4 opacity-60">
            {soldOut.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
