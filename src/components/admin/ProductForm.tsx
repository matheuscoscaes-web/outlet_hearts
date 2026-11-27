"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { slugify, CATEGORY_OPTIONS, calcDiscount } from "@/lib/utils";
import Image from "next/image";
import { X, Upload } from "lucide-react";
import VariantStockAdjustModal from "./VariantStockAdjustModal";

interface ProductFormProps {
  initialData?: {
    id?: string;
    name?: string;
    slug?: string;
    shortDescription?: string;
    description?: string;
    category?: string;
    brand?: string;
    sizes?: string[];
    colors?: string[];
    condition?: string;
    originalPrice?: number;
    outletPrice?: number;
    colorPrices?: Record<string, { outletPrice: number; originalPrice?: number }>;
    status?: string;
    images?: { id: string; url: string; altText?: string | null; color?: string | null }[];
    stock?: { quantityTotal: number };
    variants?: { id: string; color: string; size: string; quantityTotal: number }[];
  };
}

// A loja não controla estoque (os pedidos são fechados no WhatsApp), então
// os campos de estoque ficam escondidos. Mude pra true pra voltar a usar.
const STOCK_ENABLED = false;

// Chave única de uma combinação cor+tamanho nos estados locais do form.
// Tamanho vazio ("") representa "sem controle de tamanho" (estoque só por cor).
function variantKey(color: string, size: string) {
  return `${color}|||${size}`;
}

function TagListInput({
  label,
  placeholder,
  values,
  onChange,
}: {
  label: string;
  placeholder: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function addTag() {
    const value = draft.trim();
    if (!value || values.includes(value)) {
      setDraft("");
      return;
    }
    onChange([...values, value]);
    setDraft("");
  }

  function removeTag(value: string) {
    onChange(values.filter((v) => v !== value));
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium text-gray-700">{label}</label>
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTag();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
        <button
          type="button"
          onClick={addTag}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Adicionar
        </button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {values.map((v) => (
            <span
              key={v}
              className="inline-flex items-center gap-1 rounded-full bg-brand-50 text-brand-700 text-xs font-medium px-2.5 py-1"
            >
              {v}
              <button
                type="button"
                onClick={() => removeTag(v)}
                className="hover:text-brand-900"
                aria-label={`Remover ${v}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// Setas pra mover uma foto pra esquerda/direita na ordem.
function OrderArrows({
  canLeft,
  canRight,
  onMove,
}: {
  canLeft: boolean;
  canRight: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  const cls =
    "rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div className="flex gap-1">
      <button type="button" disabled={!canLeft} onClick={() => onMove(-1)} className={cls} aria-label="Mover foto pra esquerda">
        ←
      </button>
      <button type="button" disabled={!canRight} onClick={() => onMove(1)} className={cls} aria-label="Mover foto pra direita">
        →
      </button>
    </div>
  );
}

export function ProductForm({ initialData }: ProductFormProps) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const isEditing = !!initialData?.id;

  const [form, setForm] = useState({
    name: initialData?.name ?? "",
    slug: initialData?.slug ?? "",
    shortDescription: initialData?.shortDescription ?? "",
    description: initialData?.description ?? "",
    category: initialData?.category ?? "",
    brand: initialData?.brand ?? "",
    originalPrice: initialData?.originalPrice?.toString() ?? "",
    outletPrice: initialData?.outletPrice?.toString() ?? "",
    quantity: initialData?.stock?.quantityTotal?.toString() ?? "",
    status: initialData?.status ?? "ACTIVE",
  });
  const [sizes, setSizes] = useState<string[]>(initialData?.sizes ?? []);
  const [colors, setColors] = useState<string[]>(initialData?.colors ?? []);
  const [variants, setVariants] = useState(initialData?.variants ?? []);
  // Preço por cor, como texto dos inputs. Vazio = usa o preço padrão do produto.
  const [colorPriceInputs, setColorPriceInputs] = useState<
    Record<string, { outletPrice: string; originalPrice: string }>
  >(() =>
    Object.fromEntries(
      Object.entries(initialData?.colorPrices ?? {}).map(([c, p]) => [
        c,
        { outletPrice: p.outletPrice.toString(), originalPrice: p.originalPrice?.toString() ?? "" },
      ])
    )
  );

  function setColorPrice(color: string, field: "outletPrice" | "originalPrice", value: string) {
    setColorPriceInputs((prev) => ({
      ...prev,
      [color]: { ...(prev[color] ?? { outletPrice: "", originalPrice: "" }), [field]: value },
    }));
  }
  // Estoque por combinação cor+tamanho (calçados, por ex.), chaveado por variantKey().
  // Quando o produto não tem tamanhos cadastrados, o tamanho fica "" (estoque só por cor).
  const [variantStockInputs, setVariantStockInputs] = useState<Record<string, string>>({});
  const [creatingVariant, setCreatingVariant] = useState<string | null>(null);
  const usesSizeVariants = sizes.length > 0 && colors.length > 0;

  const [images, setImages] = useState<{ id: string; url: string; color: string | null }[]>(
    initialData?.images?.map((i) => ({ id: i.id, url: i.url, color: i.color ?? null })) ?? []
  );
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [pendingColors, setPendingColors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const discount =
    form.originalPrice && form.outletPrice
      ? calcDiscount(Number(form.originalPrice), Number(form.outletPrice))
      : 0;

  function handleNameChange(name: string) {
    setForm((f) => ({ ...f, name, ...(!isEditing ? { slug: slugify(name) } : {}) }));
  }

  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setPendingFiles((prev) => [...prev, ...files]);
    setPendingColors((prev) => [...prev, ...files.map(() => "")]);
    files.forEach((file) => {
      const url = URL.createObjectURL(file);
      setPreviews((prev) => [...prev, url]);
    });
  }

  function removePending(i: number) {
    setPendingFiles((prev) => prev.filter((_, idx) => idx !== i));
    setPendingColors((prev) => prev.filter((_, idx) => idx !== i));
    setPreviews((prev) => prev.filter((_, idx) => idx !== i));
  }

  function setPendingColor(i: number, color: string) {
    setPendingColors((prev) => prev.map((c, idx) => (idx === i ? color : c)));
  }

  async function removeExisting(imageId: string) {
    if (!initialData?.id) return;
    await fetch(`/api/admin/products/${initialData.id}/images`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageId }),
    });
    setImages((prev) => prev.filter((i) => i.id !== imageId));
  }

  // Troca a foto de lugar com a vizinha (direction -1 = esquerda, 1 = direita)
  // e já salva a nova ordem. A primeira foto é a principal do produto.
  async function moveExisting(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (!initialData?.id || target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);
    await fetch(`/api/admin/products/${initialData.id}/images`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageIds: next.map((i) => i.id) }),
    });
  }

  // Fotos ainda não enviadas: reordena só na tela (sobem nessa ordem ao salvar).
  function movePending(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= previews.length) return;
    const swap = <T,>(list: T[]) => {
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    };
    setPendingFiles(swap);
    setPendingColors(swap);
    setPreviews(swap);
  }

  async function updateImageColor(imageId: string, color: string) {
    if (!initialData?.id) return;
    setImages((prev) => prev.map((i) => (i.id === imageId ? { ...i, color: color || null } : i)));
    await fetch(`/api/admin/products/${initialData.id}/images`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageId, color: color || null }),
    });
  }

  async function createVariant(color: string, size: string) {
    if (!initialData?.id) return;
    const key = variantKey(color, size);
    const quantityTotal = Number(variantStockInputs[key] ?? "0");
    setCreatingVariant(key);
    const res = await fetch(`/api/admin/products/${initialData.id}/variants`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ color, size, quantityTotal }),
    });
    const data = await res.json();
    setCreatingVariant(null);
    if (res.ok) {
      setVariants((prev) => [...prev, data]);
      setVariantStockInputs((prev) => ({ ...prev, [key]: "" }));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    // Só envia cores que ainda existem e têm preço outlet preenchido.
    const colorPrices: Record<string, { outletPrice: number; originalPrice?: number }> = {};
    for (const color of colors) {
      const entry = colorPriceInputs[color];
      if (!entry?.outletPrice) continue;
      colorPrices[color] = {
        outletPrice: Number(entry.outletPrice),
        ...(entry.originalPrice ? { originalPrice: Number(entry.originalPrice) } : {}),
      };
    }

    const payload = {
      name: form.name,
      slug: form.slug,
      shortDescription: form.shortDescription,
      description: form.description,
      category: form.category,
      brand: form.brand || undefined,
      sizes,
      colors,
      originalPrice: Number(form.originalPrice),
      outletPrice: Number(form.outletPrice),
      colorPrices,
      quantity: Number(form.quantity),
      status: form.status,
    };

    const url = isEditing ? `/api/admin/products/${initialData.id}` : "/api/admin/products";
    const method = isEditing ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      if (data.details?.fieldErrors) {
        const fields = data.details.fieldErrors as Record<string, string[]>;
        const msgs = Object.entries(fields)
          .map(([field, errs]) => `${field}: ${errs.join(", ")}`)
          .join(" | ");
        setError(msgs || data.error || "Erro ao salvar produto");
      } else {
        setError(data.error ?? "Erro ao salvar produto");
      }
      setLoading(false);
      return;
    }

    const productId = data.id;

    // Upload de imagens pendentes
    if (pendingFiles.length > 0) {
      const fd = new FormData();
      pendingFiles.forEach((f) => fd.append("files", f));
      pendingColors.forEach((c) => fd.append("colors", c));
      await fetch(`/api/admin/products/${productId}/images`, {
        method: "POST",
        body: fd,
      });
    }

    // Estoque por cor (e tamanho, se cadastrado) — só cria variante pra
    // combinação que recebeu quantidade.
    const combos: { color: string; size: string }[] = usesSizeVariants
      ? colors.flatMap((color) => sizes.map((size) => ({ color, size })))
      : colors.map((color) => ({ color, size: "" }));

    for (const { color, size } of combos) {
      const qty = variantStockInputs[variantKey(color, size)];
      if (qty !== undefined && qty !== "") {
        await fetch(`/api/admin/products/${productId}/variants`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ color, size, quantityTotal: Number(qty) }),
        });
      }
    }

    router.push("/admin/produtos");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      {/* Informações básicas */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-4">
        <h2 className="font-semibold text-gray-900">Informações do produto</h2>

        <Input
          label="Nome do produto *"
          value={form.name}
          onChange={(e) => handleNameChange(e.target.value)}
          required
          placeholder="Ex: Tênis Nike Air Max 90"
        />
        <Input
          label="Slug (URL) *"
          value={form.slug}
          onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
          required
          placeholder="tenis-nike-air-max-90"
        />
        <Input
          label="Descrição curta *"
          value={form.shortDescription}
          onChange={(e) => setForm((f) => ({ ...f, shortDescription: e.target.value }))}
          required
          maxLength={150}
          placeholder="Resumo em até 150 caracteres"
        />

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-700">Descrição completa *</label>
          <textarea
            required
            rows={5}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            placeholder="Descreva o produto com detalhes..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Categoria *</label>
            <select
              required
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">Selecione...</option>
              {CATEGORY_OPTIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <Input label="Marca" value={form.brand} onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))} placeholder="Nike" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <TagListInput
            label="Tamanhos"
            placeholder="Ex: M, 42..."
            values={sizes}
            onChange={setSizes}
          />
          <TagListInput
            label="Cores"
            placeholder="Ex: Azul, Preto..."
            values={colors}
            onChange={setColors}
          />
        </div>
      </div>

      {/* Preços e estoque */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-4">
        <h2 className="font-semibold text-gray-900">{STOCK_ENABLED ? "Preços e estoque" : "Preços"}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Preço original (R$) *"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={form.originalPrice}
            onChange={(e) => setForm((f) => ({ ...f, originalPrice: e.target.value }))}
            placeholder="299.90"
          />
          <Input
            label="Preço outlet (R$) *"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={form.outletPrice}
            onChange={(e) => setForm((f) => ({ ...f, outletPrice: e.target.value }))}
            placeholder="149.90"
          />
        </div>
        {discount > 0 && (
          <p className="text-sm font-medium text-green-700 bg-green-50 rounded-lg px-3 py-2">
            ✅ Desconto de {discount}% — cliente economiza R$ {(Number(form.originalPrice) - Number(form.outletPrice)).toFixed(2)}
          </p>
        )}
        {colors.length > 0 && (
          <div className="space-y-2 border-t border-gray-100 pt-4">
            <h3 className="text-sm font-semibold text-gray-900">Preço por cor (opcional)</h3>
            <p className="text-xs text-gray-500">
              Deixe em branco pra cor usar o preço padrão acima. Na loja, o preço muda quando o cliente
              escolhe a cor ou clica numa foto dela, e a mensagem do WhatsApp já vai com o preço da cor.
            </p>
            {colors.map((color) => (
              <div key={color} className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 px-3 py-2">
                <span className="text-sm text-gray-700 flex-1 min-w-[6rem]">{color}</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={colorPriceInputs[color]?.outletPrice ?? ""}
                  onChange={(e) => setColorPrice(color, "outletPrice", e.target.value)}
                  placeholder={form.outletPrice ? `Outlet ${form.outletPrice}` : "Preço outlet"}
                  aria-label={`Preço outlet da cor ${color}`}
                  className="w-32 rounded-lg border border-gray-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={colorPriceInputs[color]?.originalPrice ?? ""}
                  onChange={(e) => setColorPrice(color, "originalPrice", e.target.value)}
                  placeholder={form.originalPrice ? `Original ${form.originalPrice}` : "Preço original"}
                  aria-label={`Preço original da cor ${color}`}
                  className="w-32 rounded-lg border border-gray-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            ))}
          </div>
        )}
        {STOCK_ENABLED && (
        <>
        <Input
          label={isEditing ? "Quantidade total em estoque (atual)" : "Quantidade em estoque *"}
          type="number"
          min="0"
          required={!isEditing}
          value={form.quantity}
          onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
          placeholder="5"
        />
        {isEditing && (
          <p className="text-xs text-amber-700 bg-amber-50 rounded px-3 py-2">
            ⚠️ Para ajustar estoque com registro de motivo, use a opção "Ajustar estoque" na listagem de produtos.
          </p>
        )}
        {colors.length > 0 && (
          <p className="text-xs text-amber-700 bg-amber-50 rounded px-3 py-2">
            ⚠️ Esse campo é ignorado na loja quando o produto tem estoque por cor definido abaixo.
          </p>
        )}
        </>
        )}
      </div>

      {/* Estoque por cor (e tamanho, quando o produto tem tamanhos cadastrados — ex: calçados) */}
      {STOCK_ENABLED && colors.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-3">
          <h2 className="font-semibold text-gray-900">
            {usesSizeVariants ? "Estoque por cor e tamanho" : "Estoque por cor"}
          </h2>
          <p className="text-xs text-gray-500 -mt-2">
            {usesSizeVariants
              ? "Defina a quantidade de cada combinação de cor e numeração — ideal pra calçados, onde a mesma cor tem várias grades. A partir da primeira combinação com estoque definido, o cliente passa a escolher cor e tamanho antes de comprar."
              : "Defina a quantidade de cada cor. A partir da primeira cor com estoque definido, o cliente passa a escolher a cor antes de comprar."}
          </p>
          <div className="space-y-2">
            {(usesSizeVariants
              ? colors.flatMap((color) => sizes.map((size) => ({ color, size })))
              : colors.map((color) => ({ color, size: "" }))
            ).map(({ color, size }) => {
              const key = variantKey(color, size);
              const rowLabel = size ? `${color} · ${size}` : color;
              const variant = variants.find((v) => v.color === color && v.size === size);
              if (variant) {
                return (
                  <div key={key} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2">
                    <span className="text-sm text-gray-700">{rowLabel}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900">{variant.quantityTotal} un.</span>
                      {isEditing && (
                        <VariantStockAdjustModal
                          variantId={variant.id}
                          label={rowLabel}
                          currentStock={variant.quantityTotal}
                          onAdjusted={(newTotal) =>
                            setVariants((prev) => prev.map((v) => (v.id === variant.id ? { ...v, quantityTotal: newTotal } : v)))
                          }
                        />
                      )}
                    </div>
                  </div>
                );
              }
              return (
                <div key={key} className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-gray-300 px-3 py-2">
                  <span className="text-sm text-gray-700">{rowLabel}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      value={variantStockInputs[key] ?? ""}
                      onChange={(e) => setVariantStockInputs((prev) => ({ ...prev, [key]: e.target.value }))}
                      placeholder="Qtd."
                      className="w-20 rounded-lg border border-gray-300 px-2 py-1 text-sm text-center focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                    {isEditing && (
                      <button
                        type="button"
                        disabled={!variantStockInputs[key] || creatingVariant === key}
                        onClick={() => createVariant(color, size)}
                        className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                      >
                        {creatingVariant === key ? "Criando..." : "Criar estoque"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Imagens */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-4">
        <h2 className="font-semibold text-gray-900">Imagens do produto</h2>
        <p className="text-xs text-gray-500 -mt-2">
          Use as setas ← → pra mudar a ordem: a primeira foto é a principal, e na vitrine cada cor
          usa a primeira foto dela.
          {colors.length > 0 && " Vincule cada foto a uma cor pra o cliente clicar na cor e ver a imagem certa."}
        </p>

        <div className="flex flex-wrap gap-3">
          {images.map((img, i) => (
            <div key={img.id} className="flex flex-col items-center gap-1.5">
              <div className="relative h-20 w-20 rounded-lg overflow-hidden border border-gray-200">
                <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
                {i === 0 && (
                  <span className="absolute bottom-0 inset-x-0 bg-black/60 text-center text-[10px] font-medium text-white">
                    Principal
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeExisting(img.id)}
                  className="absolute top-0.5 right-0.5 rounded-full bg-red-500 p-0.5 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              <OrderArrows
                canLeft={i > 0}
                canRight={i < images.length - 1}
                onMove={(d) => moveExisting(i, d)}
              />
              {colors.length > 0 && (
                <select
                  value={img.color ?? ""}
                  onChange={(e) => updateImageColor(img.id, e.target.value)}
                  className="w-20 rounded-lg border border-gray-300 px-1 py-1 text-[11px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="">Sem cor</option>
                  {colors.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              )}
            </div>
          ))}
          {previews.map((url, i) => (
            <div key={url} className="flex flex-col items-center gap-1.5">
              <div className="relative h-20 w-20 rounded-lg overflow-hidden border-2 border-dashed border-brand-300">
                <Image src={url} alt="" fill sizes="80px" className="object-cover" />
                {images.length === 0 && i === 0 && (
                  <span className="absolute bottom-0 inset-x-0 bg-black/60 text-center text-[10px] font-medium text-white">
                    Principal
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removePending(i)}
                  className="absolute top-0.5 right-0.5 rounded-full bg-red-500 p-0.5 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              <OrderArrows
                canLeft={i > 0}
                canRight={i < previews.length - 1}
                onMove={(d) => movePending(i, d)}
              />
              {colors.length > 0 && (
                <select
                  value={pendingColors[i] ?? ""}
                  onChange={(e) => setPendingColor(i, e.target.value)}
                  className="w-20 rounded-lg border border-gray-300 px-1 py-1 text-[11px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="">Sem cor</option>
                  {colors.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex h-20 w-20 flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-gray-400 hover:border-brand-400 hover:text-brand-500 transition-colors"
          >
            <Upload className="h-5 w-5" />
            <span className="text-xs mt-1">Adicionar</span>
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={handleFiles}
        />
        <p className="text-xs text-gray-500">JPEG, PNG ou WebP · Máximo 5MB por imagem</p>
      </div>

      {/* Status */}
      <div className="rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="font-semibold text-gray-900 mb-3">Status</h2>
        <div className="flex gap-4">
          {[{ value: "ACTIVE", label: "Ativo" }, { value: "INACTIVE", label: "Inativo" }].map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="status"
                value={opt.value}
                checked={form.status === opt.value}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="text-brand-600"
              />
              <span className="text-sm font-medium text-gray-700">{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex gap-3">
        <Button type="submit" loading={loading}>
          {isEditing ? "Salvar alterações" : "Cadastrar produto"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => router.back()}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
