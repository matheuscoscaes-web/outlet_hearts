// Número que recebe os pedidos (mesmo do ícone do WhatsApp no topo do site).
export const WHATSAPP_NUMBER = "5521995991200";

export function whatsappLink(message?: string) {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

// Mensagem automática quando o cliente toca em "Comprar" num produto.
export function productOrderMessage(input: {
  name: string;
  color?: string | null;
  size?: string | null;
  price: string;
  url: string;
}) {
  const lines = [
    "Olá! Vi na Black Friday da Hearts Couro e quero esse produto:",
    "",
    `*${input.name}*`,
    ...(input.color ? [`Cor: ${input.color}`] : []),
    ...(input.size ? [`Tamanho: ${input.size}`] : []),
    `Valor: ${input.price}`,
    "",
    input.url,
    "",
    "Ainda está disponível?",
  ];
  return lines.join("\n");
}
