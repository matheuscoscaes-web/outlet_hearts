"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatCurrency, calcDiscount } from "@/lib/utils";
import { priceForColor, displayPrice, type ColorPrices } from "@/lib/color-prices";
import { productOrderMessage, whatsappLink } from "@/lib/whatsapp";

interface Product {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  category: string;
  brand: string | null;
  sizes: string[];
  colors: string[];
  condition: string;
  originalPrice: number;
  outletPrice: number;
  colorPrices?: ColorPrices;
  status: string;
  images: { id: string; url: string; altText: string | null; color: string | null }[];
}

function WhatsAppIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="shrink-0">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

// Próximo produto da vitrine (aparece depois da última foto do carrossel).
export interface NextProduct {
  href: string;
  name: string;
  color: string | null;
  imageUrl: string | null;
}

type GalleryImage = Product["images"][number];

/**
 * Foto grande que arrasta pro lado: passa por todas as fotos do produto (na
 * ordem do admin, então de cor em cor) e, depois da última, mostra o próximo
 * produto da vitrine. Parar nele abre esse produto.
 */
function Gallery({
  images,
  productName,
  selected,
  onSelect,
  next,
}: {
  images: GalleryImage[];
  productName: string;
  selected: number;
  onSelect: (index: number) => void;
  next: NextProduct | null;
}) {
  const router = useRouter();
  const trackRef = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigating = useRef(false);
  const slideCount = images.length + (next ? 1 : 0);

  function currentIndex() {
    const el = trackRef.current;
    if (!el || el.clientWidth === 0) return 0;
    return Math.round(el.scrollLeft / el.clientWidth);
  }

  function scrollToIndex(index: number, behavior: ScrollBehavior = "smooth") {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: index * el.clientWidth, behavior });
  }

  function goToNext() {
    if (!next || navigating.current) return;
    navigating.current = true;
    router.push(next.href);
  }

  // Abre já na foto da cor escolhida (ex.: veio do card "Preto" da vitrine).
  useLayoutEffect(() => {
    scrollToIndex(selected, "instant");
    // só na montagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Foto trocada por fora (miniatura ou botão de cor): rola até ela.
  useEffect(() => {
    if (currentIndex() !== selected) scrollToIndex(selected);
  }, [selected]);

  // Só reage quando o arraste termina (debounce), pra não brigar com o dedo
  // do cliente no meio do gesto.
  function handleScroll() {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      const index = currentIndex();
      if (index >= images.length) goToNext();
      else if (index !== selected) onSelect(index);
    }, 120);
  }

  const arrowClass =
    "absolute top-1/2 -translate-y-1/2 hidden md:flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition-opacity hover:bg-black/80 disabled:opacity-0";

  return (
    <div className="relative group/gallery">
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scrollbar-hide rounded-xl bg-gray-100"
      >
        {images.length === 0 && (
          <div className="relative aspect-square w-full shrink-0 snap-center flex items-center justify-center text-gray-300 text-6xl">
            📦
          </div>
        )}
        {images.map((img, i) => (
          <div key={img.id} className="relative aspect-square w-full shrink-0 snap-center">
            <Image
              src={img.url}
              alt={img.altText ?? productName}
              fill
              className="object-cover"
              sizes="(min-width: 768px) 560px, 100vw"
              priority={i === selected}
            />
          </div>
        ))}
        {next && (
          <button
            type="button"
            onClick={goToNext}
            className="relative aspect-square w-full shrink-0 snap-center overflow-hidden text-left"
            aria-label={`Ver próximo produto: ${next.name}`}
          >
            {next.imageUrl && (
              <Image src={next.imageUrl} alt="" fill sizes="(min-width: 768px) 560px, 100vw" className="object-cover opacity-40" />
            )}
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 px-6 text-center">
              <span className="text-xs uppercase tracking-[0.25em] text-gray-300">Próximo</span>
              <span className="text-xl font-semibold text-white">{next.name}</span>
              {next.color && <span className="text-sm uppercase tracking-[0.15em] text-gray-300">{next.color}</span>}
              <ChevronRight className="mt-2 h-6 w-6 text-brand-500" />
            </span>
          </button>
        )}
      </div>

      {slideCount > 1 && (
        <>
          <button
            type="button"
            aria-label="Foto anterior"
            disabled={selected === 0}
            onClick={() => scrollToIndex(selected - 1)}
            className={`${arrowClass} left-3`}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label={selected >= images.length - 1 && next ? "Próximo produto" : "Próxima foto"}
            disabled={selected >= slideCount - 1}
            onClick={() => scrollToIndex(selected + 1)}
            className={`${arrowClass} right-3`}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          {images.length > 1 && (
            <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] tabular-nums text-white">
              {Math.min(selected + 1, images.length)} / {images.length}
            </span>
          )}
        </>
      )}
    </div>
  );
}

const chipClass = (selected: boolean) =>
  `rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
    selected ? "border-brand-500 bg-brand-50 text-brand-700" : "border-gray-300 text-gray-600 hover:border-brand-300"
  }`;

export default function ProductDetail({
  product,
  initialColor = null,
  next = null,
}: {
  product: Product;
  initialColor?: string | null;
  next?: NextProduct | null;
}) {
  // Sem controle de estoque: toda cor e todo tamanho podem ser pedidos, e o
  // pedido é fechado no WhatsApp. Com uma só cor/tamanho, já vem escolhido.
  const onlyColor = product.colors.length === 1 ? product.colors[0] : null;
  const onlySize = product.sizes.length === 1 ? product.sizes[0] : null;

  // Cor vinda do card da vitrine (?cor=): já abre selecionada, na foto dela.
  const startColor = initialColor && product.colors.includes(initialColor) ? initialColor : onlyColor;
  const startImg = startColor ? Math.max(0, product.images.findIndex((i) => i.color === startColor)) : 0;

  const [selectedImg, setSelectedImg] = useState(startImg);
  const [selectedColor, setSelectedColor] = useState<string | null>(startColor);
  const [selectedSize, setSelectedSize] = useState<string | null>(onlySize);
  const [error, setError] = useState("");

  function selectImage(i: number) {
    setSelectedImg(i);
    const color = product.images[i]?.color;
    if (color && product.colors.includes(color)) setSelectedColor(color);
  }

  function selectColor(color: string) {
    const idx = product.images.findIndex((img) => img.color === color);
    setSelectedColor(color);
    setError("");
    if (idx !== -1) setSelectedImg(idx);
  }

  function selectSize(size: string) {
    setSelectedSize(size);
    setError("");
  }

  // Preço muda conforme a cor escolhida. Antes da escolha, mostra o menor
  // preço entre as cores ("a partir de") quando elas têm valores diferentes.
  const fromPrice = displayPrice(product);
  const price = selectedColor ? priceForColor(product, selectedColor) : fromPrice;
  const showFrom = !selectedColor && fromPrice.priceVaries;
  const discount = calcDiscount(price.originalPrice, price.outletPrice);

  const needsColor = product.colors.length > 0 && !selectedColor;
  const needsSize = product.sizes.length > 0 && !selectedSize;
  const buyLabel = needsColor ? "Escolha uma cor" : needsSize ? "Escolha um tamanho" : "Comprar pelo WhatsApp";

  function handleBuy() {
    if (needsColor) {
      setError("Escolha uma cor pra continuar.");
      return;
    }
    if (needsSize) {
      setError("Escolha um tamanho pra continuar.");
      return;
    }
    setError("");

    const url = `${window.location.origin}/produto/${product.slug}${
      selectedColor ? `?cor=${encodeURIComponent(selectedColor)}` : ""
    }`;
    const message = productOrderMessage({
      name: product.name,
      color: selectedColor,
      size: selectedSize,
      price: formatCurrency(price.outletPrice),
      url,
    });
    window.open(whatsappLink(message), "_blank", "noopener,noreferrer");
  }

  return (
    <>
      {/* Coluna de imagens */}
      <div className="flex flex-col gap-3 min-w-0">
        <Gallery
          images={product.images}
          productName={product.name}
          selected={selectedImg}
          onSelect={selectImage}
          next={next}
        />
        {product.images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto scrollbar-hide">
            {product.images.map((img, i) => (
              <button
                key={img.id}
                onClick={() => selectImage(i)}
                className={`relative h-16 w-16 shrink-0 rounded-lg overflow-hidden border-2 transition-colors ${i === selectedImg ? "border-brand-500" : "border-gray-200"}`}
              >
                <Image src={img.url} alt={img.altText ?? ""} fill sizes="64px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Coluna de informações */}
      <div className="flex flex-col gap-4 pb-24 md:pb-0">
        {discount > 0 && (
          <div>
            <span className="rounded-sm bg-brand-500 px-2 py-0.5 text-xs font-bold tabular-nums text-black">
              Black Friday · -{discount}%
            </span>
          </div>
        )}

        <div>
          <p className="text-sm text-gray-500">{product.brand} · {product.category}</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 mt-1">{product.name}</h1>
          <p className="mt-2 text-gray-600">{product.shortDescription}</p>
        </div>

        {product.colors.length > 0 && (
          <div>
            <p className="text-sm text-gray-600 mb-1.5">
              🎨 <strong>{product.colors.length > 1 ? "Cores" : "Cor"}:</strong>
              {!selectedColor && <span className="text-brand-600 font-medium"> escolha uma</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((c) => (
                <button key={c} type="button" onClick={() => selectColor(c)} className={chipClass(selectedColor === c)}>
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {product.sizes.length > 0 && (
          <div>
            <p className="text-sm text-gray-600 mb-1.5">
              📏 <strong>{product.sizes.length > 1 ? "Tamanhos" : "Tamanho"}:</strong>
              {!selectedSize && <span className="text-brand-600 font-medium"> escolha um</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((sz) => (
                <button key={sz} type="button" onClick={() => selectSize(sz)} className={chipClass(selectedSize === sz)}>
                  {sz}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="border-y border-gray-100 py-4">
          <p className="text-sm text-gray-500 line-through">{formatCurrency(price.originalPrice)}</p>
          <p className="text-3xl font-semibold text-gray-900 tabular-nums">
            {showFrom && <span className="text-base font-medium text-gray-500">a partir de </span>}
            {formatCurrency(price.outletPrice)}
          </p>
          {price.originalPrice > price.outletPrice && (
            <p className="text-sm text-brand-500 mt-1">
              Você economiza {formatCurrency(price.originalPrice - price.outletPrice)}
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        {/* CTA fixo no mobile, inline no desktop */}
        <div className="hidden md:flex md:flex-col md:gap-3">
          <Button size="lg" onClick={handleBuy} className="w-full text-sm font-semibold uppercase tracking-[0.15em]">
            <WhatsAppIcon />
            {buyLabel}
          </Button>
          <p className="text-xs text-center text-gray-500">
            Você fala direto com a gente no WhatsApp pra combinar pagamento e entrega.
          </p>
        </div>

        <div className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-black/95 backdrop-blur px-4 pt-3 pb-safe">
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-gray-400 line-through leading-tight">{formatCurrency(price.originalPrice)}</p>
              <p className="text-lg font-bold text-brand-600 leading-tight tabular-nums">
                {showFrom && <span className="text-[11px] font-medium text-gray-500">a partir de </span>}
                {formatCurrency(price.outletPrice)}
              </p>
            </div>
            <Button size="lg" onClick={handleBuy} className="flex-1 text-xs font-semibold uppercase tracking-[0.1em]">
              <WhatsAppIcon />
              {buyLabel}
            </Button>
          </div>
        </div>

        {/* Descrição */}
        <div className="border-t border-gray-200 pt-4 mt-2">
          <h2 className="text-xs uppercase tracking-[0.2em] text-gray-500 mb-3">Descrição</h2>
          <div className="prose prose-sm text-gray-600 whitespace-pre-line">{product.description}</div>
        </div>
      </div>
    </>
  );
}
