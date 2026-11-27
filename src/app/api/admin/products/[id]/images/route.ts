import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminFromRequest } from "@/lib/auth";
import { uploadProductImage, deleteProductImage } from "@/lib/supabase";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = getAdminFromRequest(req);
  if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { id } = await params;

  const formData = await req.formData();
  const files = formData.getAll("files") as File[];
  const colors = formData.getAll("colors") as string[];

  if (!files.length) {
    return NextResponse.json({ error: "Nenhum arquivo enviado" }, { status: 400 });
  }

  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const MAX_SIZE = 5 * 1024 * 1024; // 5MB

  const results = [];

  // Fotos novas entram depois das que já existem, na ordem em que vieram.
  const last = await prisma.productImage.aggregate({ where: { productId: id }, _max: { order: true } });
  let nextOrder = (last._max.order ?? -1) + 1;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: `Tipo não permitido: ${file.type}. Use JPEG, PNG ou WebP.` },
        { status: 400 }
      );
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: `${file.name} excede 5MB.` }, { status: 400 });
    }

    const url = await uploadProductImage(file, id);
    const image = await prisma.productImage.create({
      data: { productId: id, url, altText: file.name, color: colors[i] || null, order: nextOrder++ },
    });
    results.push(image);
  }

  return NextResponse.json(results, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = getAdminFromRequest(req);
  if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { id: productId } = await params;
  const { imageId, color } = await req.json().catch(() => ({}));

  if (!imageId) {
    return NextResponse.json({ error: "imageId obrigatório" }, { status: 400 });
  }

  const image = await prisma.productImage.findUnique({ where: { id: imageId } });
  if (!image || image.productId !== productId) {
    return NextResponse.json({ error: "Imagem não encontrada" }, { status: 404 });
  }

  const updated = await prisma.productImage.update({
    where: { id: imageId },
    data: { color: color || null },
  });

  return NextResponse.json(updated);
}

// Reordena as fotos do produto: recebe os ids na ordem desejada (a primeira
// vira a foto principal).
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = getAdminFromRequest(req);
  if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { id: productId } = await params;
  const { imageIds } = await req.json().catch(() => ({}));

  if (!Array.isArray(imageIds) || imageIds.some((v) => typeof v !== "string")) {
    return NextResponse.json({ error: "imageIds inválido" }, { status: 400 });
  }

  const owned = await prisma.productImage.findMany({
    where: { productId, id: { in: imageIds } },
    select: { id: true },
  });
  const ownedIds = new Set(owned.map((i) => i.id));
  const ordered = (imageIds as string[]).filter((imageId) => ownedIds.has(imageId));

  await prisma.$transaction(
    ordered.map((imageId, order) => prisma.productImage.update({ where: { id: imageId }, data: { order } }))
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = getAdminFromRequest(req);
  if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const { id: productId } = await params;
  const { imageId } = await req.json();

  const image = await prisma.productImage.findUnique({ where: { id: imageId } });
  if (!image || image.productId !== productId) {
    return NextResponse.json({ error: "Imagem não encontrada" }, { status: 404 });
  }

  await deleteProductImage(image.url);
  await prisma.productImage.delete({ where: { id: imageId } });

  return NextResponse.json({ ok: true });
}
