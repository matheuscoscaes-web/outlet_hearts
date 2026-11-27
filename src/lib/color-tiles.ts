import { displayPrice, priceForColor } from "@/lib/color-prices";

interface TileSource {
  id: string;
  slug: string;
  name: string;
  status: string;
  condition: string;
  originalPrice: number;
  outletPrice: number;
  colorPrices?: unknown;
  colors?: string[];
  images: { url: string; altText?: string | null; color?: string | null }[];
}

// Um card da vitrine: um produto numa cor específica (ou o produto inteiro,
// quando ele não tem cores).
export interface ColorTile {
  id: string;
  name: string;
  slug: string;
  href: string;
  color: string | null;
  status: string;
  condition: string;
  originalPrice: number;
  outletPrice: number;
  priceVaries: boolean;
  images: { url: string; altText?: string | null }[];
}

/**
 * Abre um produto em um card por cor, com a foto e o preço daquela cor, pra
 * vitrine mostrar de cara todas as cores. Sem controle de estoque: toda cor
 * cadastrada aparece (o pedido é fechado no WhatsApp). Produto sem cores vira
 * um card só.
 */
export function colorTiles(p: TileSource): ColorTile[] {
  const colors = p.colors?.length
    ? p.colors
    : [...new Set(p.images.map((i) => i.color).filter((c): c is string => !!c))];

  if (colors.length === 0) {
    const price = displayPrice(p);
    return [
      {
        id: p.id,
        name: p.name,
        slug: p.slug,
        href: `/produto/${p.slug}`,
        color: null,
        status: p.status,
        condition: p.condition,
        originalPrice: price.originalPrice,
        outletPrice: price.outletPrice,
        priceVaries: false,
        images: p.images.slice(0, 1),
      },
    ];
  }

  return colors.map((color) => {
    const image = p.images.find((i) => i.color === color) ?? p.images[0];
    const price = priceForColor(p, color);
    return {
      id: `${p.id}::${color}`,
      name: p.name,
      slug: p.slug,
      href: `/produto/${p.slug}?cor=${encodeURIComponent(color)}`,
      color,
      status: p.status,
      condition: p.condition,
      originalPrice: price.originalPrice,
      outletPrice: price.outletPrice,
      priceVaries: false,
      images: image ? [image] : [],
    };
  });
}
