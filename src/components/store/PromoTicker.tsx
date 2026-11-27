const ITEMS = [
  "Black Friday",
  "Descontos reais",
  "Estoque limitado",
  "Reserva de 15 minutos",
  "Pix, cartão e boleto",
];

// Faixa rolante amarela no topo. O conteúdo é duplicado pra animação
// (translateX -50%) emendar sem salto.
export function PromoTicker() {
  const row = [...ITEMS, ...ITEMS];
  return (
    <div className="overflow-hidden bg-brand-500 text-black" aria-label="Black Friday: descontos reais, estoque limitado">
      <div className="bf-marquee flex w-max" aria-hidden="true">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0">
            {row.map((item, i) => (
              <span
                key={`${copy}-${i}`}
                className="flex items-center gap-4 px-4 py-1.5 font-heading text-xs sm:text-sm uppercase tracking-wider whitespace-nowrap"
              >
                {item}
                <span className="text-black/60">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
