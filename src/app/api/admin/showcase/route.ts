import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminFromRequest } from "@/lib/auth";
import { parseTileOrder } from "@/lib/color-tiles";

const bodySchema = z.object({
  // Cards da seção na ordem desejada. key = cor do card ("" = produto sem cor).
  items: z
    .array(z.object({ productId: z.string().min(1), key: z.string() }))
    .min(1)
    .max(1000),
});

// Salva a ordem dos cards de uma seção da vitrine: a posição de cada card é o
// índice dele na lista enviada.
export async function POST(req: NextRequest) {
  const admin = getAdminFromRequest(req);
  if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const byProduct = new Map<string, Record<string, number>>();
  parsed.data.items.forEach(({ productId, key }, position) => {
    const entry = byProduct.get(productId) ?? {};
    entry[key] = position;
    byProduct.set(productId, entry);
  });

  const products = await prisma.product.findMany({
    where: { id: { in: [...byProduct.keys()] } },
    select: { id: true, tileOrder: true },
  });

  await prisma.$transaction(
    products.map((p) =>
      prisma.product.update({
        where: { id: p.id },
        // Mantém posições de outras cores que não vieram nesta lista.
        data: { tileOrder: { ...parseTileOrder(p.tileOrder), ...byProduct.get(p.id) } },
      })
    )
  );

  return NextResponse.json({ ok: true, updated: products.length });
}
