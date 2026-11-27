"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronsDown, ChevronsUp } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface OrganizerItem {
  id: string;
  productId: string;
  key: string;
  name: string;
  color: string | null;
  price: string;
  imageUrl: string | null;
}

export interface OrganizerSection {
  title: string;
  items: OrganizerItem[];
}

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, item);
  return next;
}

export function ShowcaseOrganizer({ sections }: { sections: OrganizerSection[] }) {
  const router = useRouter();
  const withItems = sections.filter((s) => s.items.length > 0);
  const [active, setActive] = useState(withItems[0]?.title ?? sections[0]?.title ?? "");
  const [orders, setOrders] = useState<Record<string, OrganizerItem[]>>(
    () => Object.fromEntries(sections.map((s) => [s.title, s.items]))
  );
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const items = orders[active] ?? [];

  function reorder(from: number, to: number) {
    if (to === from || to < 0 || to >= items.length) return;
    setOrders((prev) => ({ ...prev, [active]: move(prev[active], from, to) }));
    setDirty((prev) => ({ ...prev, [active]: true }));
    setMessage(null);
  }

  // Campo de posição: digita o número (1 = primeiro) e o card vai pra lá.
  function moveToPosition(from: number, value: string) {
    const pos = Number(value);
    if (!Number.isInteger(pos) || pos < 1) return;
    reorder(from, Math.min(pos, items.length) - 1);
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/admin/showcase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: items.map((i) => ({ productId: i.productId, key: i.key })) }),
    });
    setSaving(false);
    if (!res.ok) {
      setMessage({ type: "error", text: "Não deu pra salvar. Tente de novo." });
      return;
    }
    setDirty((prev) => ({ ...prev, [active]: false }));
    setMessage({ type: "ok", text: `Ordem de ${active} salva. Já aparece assim na loja.` });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* Abas das seções */}
      <div className="flex flex-wrap gap-2">
        {sections.map((s) => (
          <button
            key={s.title}
            type="button"
            onClick={() => {
              setActive(s.title);
              setMessage(null);
            }}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              active === s.title
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-gray-300 text-gray-700 hover:border-brand-400"
            }`}
          >
            {s.title}
            <span className="ml-1.5 text-xs opacity-70">{orders[s.title]?.length ?? 0}</span>
            {dirty[s.title] && <span className="ml-1 text-xs">•</span>}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white">
        {items.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-500">Nenhum produto nessa seção ainda.</p>
        ) : (
          <ol className="divide-y divide-gray-100">
            {items.map((item, i) => (
              <li key={item.id} className="flex items-center gap-3 px-3 py-2.5">
                <input
                  key={`${item.id}-${i}`}
                  type="number"
                  min={1}
                  max={items.length}
                  defaultValue={i + 1}
                  onBlur={(e) => moveToPosition(i, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      moveToPosition(i, (e.target as HTMLInputElement).value);
                    }
                  }}
                  aria-label={`Posição de ${item.name}${item.color ? ` ${item.color}` : ""}`}
                  className="w-14 rounded-lg border border-gray-300 px-2 py-1 text-center text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-md bg-gray-100">
                  {item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="48px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900">{item.name}</p>
                  <p className="truncate text-xs text-gray-500">
                    {item.color ?? "Sem cor"} · {item.price}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  {[
                    { icon: ChevronsUp, label: "Mover pro topo", to: 0, disabled: i === 0 },
                    { icon: ArrowUp, label: "Subir", to: i - 1, disabled: i === 0 },
                    { icon: ArrowDown, label: "Descer", to: i + 1, disabled: i === items.length - 1 },
                    { icon: ChevronsDown, label: "Mover pro fim", to: items.length - 1, disabled: i === items.length - 1 },
                  ].map(({ icon: Icon, label, to, disabled }) => (
                    <button
                      key={label}
                      type="button"
                      title={label}
                      aria-label={label}
                      disabled={disabled}
                      onClick={() => reorder(i, to)}
                      className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-25 disabled:hover:bg-transparent"
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {message && (
        <p
          className={`rounded-lg px-3 py-2 text-sm ${
            message.type === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </p>
      )}

      {items.length > 0 && (
        <Button onClick={save} loading={saving} disabled={!dirty[active]}>
          {dirty[active] ? `Salvar ordem de ${active}` : "Ordem salva"}
        </Button>
      )}
    </div>
  );
}
