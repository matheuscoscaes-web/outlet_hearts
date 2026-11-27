import { prisma } from "@/lib/prisma";
import { getProductAvailability } from "@/lib/product-stock";
import { mpPaymentRefund } from "@/lib/mercadopago";
import type { Prisma } from "@prisma/client";

interface MpPaymentData {
  id?: number | string;
  status?: string | null;
  payment_type_id?: string | null;
  payment_method_id?: string | null;
}

/**
 * Aplica o resultado de um pagamento do Mercado Pago no pedido (Order/Payment/
 * Reservation/Stock). Idempotente: se o pedido já estiver PAID ou CANCELLED,
 * não faz nada — pode ser chamada tanto no retorno síncrono do checkout
 * (cartão) quanto pelo webhook/polling (pix/boleto) sem duplicar o efeito.
 *
 * Pedidos EXPIRED (a reserva estourou o prazo antes do pagamento confirmar)
 * são olhados aqui só pra poder estornar: assim que a reserva expira o
 * estoque já volta a ficar disponível pra qualquer outra pessoa, então um
 * pagamento aprovado depois disso nunca vira venda (senão dá pra vender a
 * mesma unidade duas vezes) — o dinheiro é devolvido automaticamente no
 * Mercado Pago em vez de confirmar o pedido.
 */
export async function finalizeOrderPayment(orderId: string, mpData: MpPaymentData) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { reservation: true, payment: true },
  });

  if (!order) return;
  const wasExpired = order.status === "EXPIRED";
  if (order.status !== "PENDING" && !wasExpired) return;

  const mpStatus = mpData.status;
  const mpMethod = mpData.payment_type_id ?? mpData.payment_method_id;

  if (mpStatus === "approved" && wasExpired) {
    // Marca o pedido antes de estornar, pra webhook e polling chegando juntos
    // não tentarem estornar o mesmo pagamento duas vezes.
    const claim = await prisma.order.updateMany({
      where: { id: order.id, status: "EXPIRED" },
      data: { status: "REFUNDED" },
    });
    if (claim.count === 0) return;
    try {
      await mpPaymentRefund.total({ payment_id: Number(mpData.id) });
      await prisma.payment.update({
        where: { orderId: order.id },
        data: {
          status: "REFUNDED",
          gatewayId: String(mpData.id),
          method: mpMethod,
          gatewayResponse: mpData as object,
        },
      });
    } catch (err) {
      console.error(`[finalize-payment] Falha ao estornar pagamento expirado do pedido ${order.id}:`, err);
      // volta pra EXPIRED pra reconciliação tentar de novo e o admin enxergar
      await prisma.order
        .updateMany({ where: { id: order.id, status: "REFUNDED" }, data: { status: "EXPIRED" } })
        .catch(() => {});
      // guarda o retorno do MP mesmo com o estorno falhando, pra dar pra
      // conferir/estornar manualmente depois — não pode ficar sem rastro.
      await prisma.payment
        .update({
          where: { orderId: order.id },
          data: { gatewayId: String(mpData.id), method: mpMethod, gatewayResponse: mpData as object },
        })
        .catch(() => {});
    }
  } else if (mpStatus === "approved") {
    const converted = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Trava a reserva primeiro, com update condicional: se a expiração (ou
      // o cliente reservando de novo) já liberou o estoque, não vira venda.
      const claimed = await tx.reservation.updateMany({
        where: { id: order.reservationId, status: "ACTIVE" },
        data: { status: "CONVERTED" },
      });
      if (claimed.count === 0) return false;

      await tx.payment.update({
        where: { orderId: order.id },
        data: {
          status: "APPROVED",
          gatewayId: String(mpData.id),
          method: mpMethod,
          gatewayResponse: mpData as object,
          paidAt: new Date(),
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { status: "PAID" },
      });

      const stockDelta = {
        quantityReserved: { decrement: order.reservation.quantity },
        quantitySold: { increment: order.reservation.quantity },
      };

      if (order.reservation.productVariantId) {
        await tx.productVariant.update({
          where: { id: order.reservation.productVariantId },
          data: stockDelta,
        });
      } else {
        await tx.stock.update({
          where: { productId: order.reservation.productId },
          data: stockDelta,
        });
      }

      const available = await getProductAvailability(order.reservation.productId, tx);
      if (available <= 0) {
        await tx.product.update({
          where: { id: order.reservation.productId },
          data: { status: "SOLD_OUT" },
        });
      }
      return true;
    });

    if (!converted) {
      // A reserva já não estava ativa: o estoque foi liberado, então esse
      // pagamento não pode virar venda. Marca como expirado e estorna.
      await prisma.order.updateMany({
        where: { id: order.id, status: "PENDING" },
        data: { status: "EXPIRED" },
      });
      const fresh = await prisma.order.findUnique({ where: { id: order.id }, select: { status: true } });
      if (fresh?.status === "EXPIRED") await finalizeOrderPayment(order.id, mpData);
    }
  } else if (mpStatus === "rejected" || mpStatus === "cancelled") {
    if (wasExpired) {
      // reserva já foi liberada pela expiração, não tem o que cancelar de
      // novo — só deixa o pagamento registrado como recusado.
      await prisma.payment.update({
        where: { orderId: order.id },
        data: {
          status: "REJECTED",
          gatewayId: String(mpData.id),
          gatewayResponse: mpData as object,
        },
      });
      return;
    }

    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.payment.update({
        where: { orderId: order.id },
        data: {
          status: "REJECTED",
          gatewayId: String(mpData.id),
          gatewayResponse: mpData as object,
        },
      });

      await tx.order.updateMany({
        where: { id: order.id, status: "PENDING" },
        data: { status: "CANCELLED" },
      });

      // Só devolve o estoque reservado se a reserva ainda estava ativa
      // (senão a expiração já devolveu e ia descontar duas vezes).
      const claimed = await tx.reservation.updateMany({
        where: { id: order.reservationId, status: "ACTIVE" },
        data: { status: "CANCELLED" },
      });
      if (claimed.count === 0) return;

      if (order.reservation.productVariantId) {
        await tx.productVariant.update({
          where: { id: order.reservation.productVariantId },
          data: { quantityReserved: { decrement: order.reservation.quantity } },
        });
      } else {
        await tx.stock.update({
          where: { productId: order.reservation.productId },
          data: { quantityReserved: { decrement: order.reservation.quantity } },
        });
      }
    });
  } else if (mpData.id) {
    // pix/boleto ainda pendente: guarda o id do pagamento no Mercado Pago
    // para permitir consultar o status depois (não depende só do webhook).
    await prisma.payment.update({
      where: { orderId: order.id },
      data: { gatewayId: String(mpData.id), method: mpMethod },
    });
  }
}

/**
 * Reverte um pedido CANCELLED cujo pagamento, ao reconsultar o Mercado Pago,
 * aparece como aprovado — cobre o caso de uma aprovação de pix/boleto que
 * chegou depois de uma rejeição anterior já ter cancelado o pedido (a rota de
 * webhook ignora esse evento tardio porque só processa pedidos PENDING/EXPIRED).
 *
 * Só troca o status do pedido/pagamento: não mexe em reserva nem em estoque,
 * já que ambos já foram liberados quando o pedido foi cancelado e o item pode
 * já ter sido vendido para outra pessoa — quem aciona a reconciliação manual
 * precisa conferir a disponibilidade antes de expedir.
 */
export async function recoverCancelledPayment(orderId: string, mpData: MpPaymentData) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });

  if (!order || order.status !== "CANCELLED") return false;
  if (mpData.status !== "approved") return false;

  await prisma.$transaction([
    prisma.payment.update({
      where: { orderId: order.id },
      data: {
        status: "APPROVED",
        gatewayId: String(mpData.id),
        method: mpData.payment_type_id ?? mpData.payment_method_id,
        gatewayResponse: mpData as object,
        paidAt: new Date(),
      },
    }),
    prisma.order.update({
      where: { id: order.id },
      data: { status: "PAID" },
    }),
  ]);

  return true;
}
