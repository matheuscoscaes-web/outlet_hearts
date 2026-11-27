import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { mpPayment } from "@/lib/mercadopago";
import { finalizeOrderPayment } from "@/lib/finalize-payment";

// O Mercado Pago só aceita validade de Pix entre 30 minutos e 30 dias. Quando
// o cliente gera o Pix, o QR passa a valer 31 min e a reserva é estendida pra
// cobrir esse prazo + uma folga, pra aprovação que chega em cima da hora
// (webhook atrasado) ainda encontrar a reserva ativa. Depois disso o QR não
// pode mais ser pago, então não sobra pagamento "atrasado" pra estornar.
const PIX_VALID_MINUTES = 31;
const PIX_RESERVATION_GRACE_MINUTES = 5;

// Formato aceito pelo MP: 2026-11-27T18:30:00.000-03:00 (horário de Brasília).
function toMpDate(date: Date) {
  return new Date(date.getTime() - 3 * 60 * 60 * 1000).toISOString().replace("Z", "-03:00");
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { formData, orderId } = body;

  if (!formData || !orderId) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { reservation: true },
  });

  if (!order) {
    return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 });
  }

  if (order.status !== "PENDING") {
    return NextResponse.json({ error: "Pedido já processado" }, { status: 409 });
  }

  // Só aceita Pix ou cartão de crédito (pagamento com token de cartão).
  // Bloqueia boleto/lotérica/débito mesmo se alguém montar a requisição na mão.
  const methodId = String(formData.payment_method_id ?? "");
  const isPix = methodId === "pix";
  const isCreditCard = !!formData.token && !methodId.startsWith("deb");
  if (!isPix && !isCreditCard) {
    return NextResponse.json(
      { error: "Forma de pagamento não aceita. Use Pix ou cartão de crédito." },
      { status: 400 }
    );
  }

  // Não deixa pagar reserva vencida ou cancelada: o estoque já pode ter ido
  // pra outra pessoa.
  const now = new Date();
  const reservationGone = "Sua reserva expirou. Volte ao produto e reserve novamente.";
  if (order.reservation.status !== "ACTIVE" || order.reservation.expiresAt <= now) {
    return NextResponse.json({ error: reservationGone }, { status: 409 });
  }

  let pixExpiresAt: Date | null = null;
  let reservationExpiresAt = order.reservation.expiresAt;
  if (isPix) {
    pixExpiresAt = new Date(now.getTime() + PIX_VALID_MINUTES * 60 * 1000);
    reservationExpiresAt = new Date(pixExpiresAt.getTime() + PIX_RESERVATION_GRACE_MINUTES * 60 * 1000);
    // Condicional: se a expiração rodou nesse meio-tempo, não ressuscita a reserva.
    const extended = await prisma.reservation.updateMany({
      where: { id: order.reservationId, status: "ACTIVE", expiresAt: { gt: now } },
      data: { expiresAt: reservationExpiresAt },
    });
    if (extended.count === 0) {
      return NextResponse.json({ error: reservationGone }, { status: 409 });
    }
  }

  try {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;

    const payment = await mpPayment.create({
      body: {
        ...formData,
        ...(pixExpiresAt ? { date_of_expiration: toMpDate(pixExpiresAt) } : {}),
        external_reference: orderId,
        ...(baseUrl && !baseUrl.includes("localhost")
          ? { notification_url: `${baseUrl}/api/payments/webhook` }
          : {}),
      },
    });

    // Confirma o pedido de imediato quando a resposta já vem definitiva
    // (cartão aprova/recusa na hora) — não depende só do webhook chegar.
    if (payment.status && payment.id) {
      await finalizeOrderPayment(orderId, {
        id: payment.id,
        status: payment.status,
        payment_type_id: payment.payment_type_id,
        payment_method_id: payment.payment_method_id,
      });
    }

    const transactionData = payment.point_of_interaction?.transaction_data;

    return NextResponse.json({
      id: payment.id,
      status: payment.status,
      statusDetail: payment.status_detail ?? null,
      qrCode: transactionData?.qr_code ?? null,
      qrCodeBase64: transactionData?.qr_code_base64 ?? null,
      ticketUrl: transactionData?.ticket_url ?? payment.transaction_details?.external_resource_url ?? null,
      // Até quando dá pra pagar (no Pix, a validade do QR), pro cronômetro do
      // checkout acompanhar. A reserva em si dura uns minutos a mais, de folga.
      payUntil: (pixExpiresAt ?? reservationExpiresAt).toISOString(),
    });
  } catch (err) {
    console.error("[POST /api/payments/process]", err);

    // Guarda o erro real (sem vazar detalhe sensível pro cliente) pra dar
    // pra diagnosticar depois — hoje isso desaparecia num "erro interno"
    // genérico sem deixar rastro nenhum no banco.
    const cause = err && typeof err === "object" && "cause" in err ? (err as { cause?: unknown }).cause : undefined;
    const errorDetails = {
      message: err instanceof Error ? err.message : String(err),
      cause: cause ?? null,
      capturedAt: new Date().toISOString(),
    };

    await prisma.payment
      .update({ where: { orderId }, data: { gatewayResponse: errorDetails } })
      .catch(() => {});

    return NextResponse.json(
      { error: "Erro ao processar pagamento. Tente novamente ou use outra forma de pagamento." },
      { status: 500 }
    );
  }
}
