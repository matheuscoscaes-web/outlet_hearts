export type ColorPrices = Record<string, { outletPrice: number; originalPrice?: number }>;

interface PricedProduct {
  originalPrice: number | { toString(): string };
  outletPrice: number | { toString(): string };
  colorPrices?: unknown;
}

// Lê o JSON do banco de forma defensiva: ignora entradas inválidas.
export function parseColorPrices(value: unknown): ColorPrices {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: ColorPrices = {};
  for (const [color, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!entry || typeof entry !== "object") continue;
    const { outletPrice, originalPrice } = entry as Record<string, unknown>;
    const outlet = Number(outletPrice);
    if (!Number.isFinite(outlet) || outlet <= 0) continue;
    const original = Number(originalPrice);
    result[color] = {
      outletPrice: outlet,
      ...(Number.isFinite(original) && original > 0 ? { originalPrice: original } : {}),
    };
  }
  return result;
}

// Preço efetivo de uma cor (ou o padrão do produto, se a cor não tiver preço próprio).
export function priceForColor(product: PricedProduct, color?: string | null) {
  const base = {
    originalPrice: Number(product.originalPrice),
    outletPrice: Number(product.outletPrice),
  };
  if (!color) return base;
  const entry = parseColorPrices(product.colorPrices)[color];
  if (!entry) return base;
  return {
    originalPrice: entry.originalPrice ?? base.originalPrice,
    outletPrice: entry.outletPrice,
  };
}

// Preço pra vitrine: o menor entre as cores vendáveis (com estoque por cor),
// e se há variação de preço entre elas ("a partir de").
export function displayPrice(product: PricedProduct & { variants?: { color: string }[] }) {
  const base = priceForColor(product);
  const colors = [...new Set((product.variants ?? []).map((v) => v.color))];
  if (colors.length === 0) return { ...base, priceVaries: false };
  const prices = colors.map((c) => priceForColor(product, c));
  const min = prices.reduce((a, b) => (b.outletPrice < a.outletPrice ? b : a));
  const priceVaries = prices.some((p) => p.outletPrice !== min.outletPrice);
  return { ...min, priceVaries };
}
