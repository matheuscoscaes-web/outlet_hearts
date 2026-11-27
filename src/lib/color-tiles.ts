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
  tileOrder?: unknown;
  colors?: string[];
  images: { url: string; altText?: string | null; color?: string | null }[];
}

// Um card da vitrine: um produto numa cor específica (ou o produto inteiro,
// quando ele não tem cores).
export interface ColorTile {
  id: string;
  productId: string;
  // Chave do card dentro do produto: a cor, ou "" pro produto sem cor.
  orderKey: string;
  // Posição escolhida em Admin → Vitrine (null = sem posição, vai pro fim).
  position: number | null;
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

export function parseTileOrder(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [key, pos] of Object.entries(value as Record<string, unknown>)) {
    if (typeof pos === "number" && Number.isFinite(pos)) result[key] = pos;
  }
  return result;
}

/**
 * Abre um produto em um card por cor, com a foto e o preço daquela cor, pra
 * vitrine mostrar de cara todas as cores. Sem controle de estoque: toda cor
 * cadastrada aparece (o pedido é fechado no WhatsApp). Produto sem cores vira
 * um card só.
 */
export function colorTiles(p: TileSource): ColorTile[] {
  const order = parseTileOrder(p.tileOrder);
  const colors = p.colors?.length
    ? p.colors
    : [...new Set(p.images.map((i) => i.color).filter((c): c is string => !!c))];

  if (colors.length === 0) {
    const price = displayPrice(p);
    return [
      {
        id: p.id,
        productId: p.id,
        orderKey: "",
        position: order[""] ?? null,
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
      productId: p.id,
      orderKey: color,
      position: order[color] ?? null,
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

/**
 * Ordena os cards de uma seção: primeiro os que têm posição escolhida no
 * admin (na ordem escolhida), depois os sem posição (produto/cor novos), na
 * ordem original (produtos mais recentes primeiro).
 */
export function sortTiles(tiles: ColorTile[]): ColorTile[] {
  return tiles
    .map((t, i) => ({ t, i }))
    .sort((a, b) => {
      const pa = a.t.position;
      const pb = b.t.position;
      if (pa !== null && pb !== null) return pa - pb || a.i - b.i;
      if (pa !== null) return -1;
      if (pb !== null) return 1;
      return a.i - b.i;
    })
    .map(({ t }) => t);
}
