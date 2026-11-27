import { CATEGORY_OPTIONS } from "@/lib/utils";
import { colorTiles, sortTiles, type ColorTile } from "@/lib/color-tiles";

type ShowcaseProduct = Parameters<typeof colorTiles>[0] & { category: string };

export interface ShowcaseSection {
  title: string;
  href: string;
  tiles: ColorTile[];
}

/**
 * Monta as seções da vitrine do mesmo jeito em todo lugar (home, admin e
 * "próximo produto"): uma por categoria, na ordem de CATEGORY_OPTIONS, e
 * "Outros" pra categoria fora da lista. Cada seção já vem na ordem escolhida
 * em Admin → Vitrine.
 */
export function buildSections(products: ShowcaseProduct[]): ShowcaseSection[] {
  const tilesOf = (match: (category: string) => boolean) =>
    sortTiles(products.filter((p) => match(p.category)).flatMap((p) => colorTiles(p)));

  const sections = CATEGORY_OPTIONS.map((cat) => ({
    title: cat,
    href: `/produtos?categoria=${encodeURIComponent(cat)}`,
    tiles: tilesOf((c) => c === cat),
  }));
  const others = tilesOf((c) => !CATEGORY_OPTIONS.includes(c));
  if (others.length > 0) sections.push({ title: "Outros", href: "/produtos", tiles: others });
  return sections.filter((s) => s.tiles.length > 0);
}

/**
 * Próximo produto depois deste, seguindo a vitrine: o próximo produto
 * diferente na seção dele; no fim da seção, o primeiro da seção seguinte.
 * Retorna o primeiro card desse produto (foto + cor + link).
 */
export function nextProductTile(sections: ShowcaseSection[], productId: string): ColorTile | null {
  // Ordem dos produtos na vitrine inteira (cada produto conta uma vez, na
  // posição do primeiro card dele).
  const firstTiles: ColorTile[] = [];
  const seen = new Set<string>();
  for (const section of sections) {
    for (const tile of section.tiles) {
      if (seen.has(tile.productId)) continue;
      seen.add(tile.productId);
      firstTiles.push(tile);
    }
  }
  const index = firstTiles.findIndex((t) => t.productId === productId);
  if (index === -1) return null;
  return firstTiles[index + 1] ?? null;
}
