import { useEffect, useState } from 'react';
import { FileUp, Link2, Wand2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Modal } from './ui';
import { parseReceiptText } from '../utils/smartParser';
import { CATEGORIES, UNITS, parseNumber, todayISO } from '../utils/formatters';

const SAMPLE = `Arroz 5kg - 24.90
Leite Integral 12x 4.50
2x Banana 1.5kg 30
Pão de forma - 3,20
Detergente Líquido 500ml 1,99`;

export default function SmartImportModal({ open, onClose }) {
  const { products, settings, importItems, toast } = useStore();
  const [text, setText] = useState('');
  const [items, setItems] = useState(null);
  const [mode, setMode] = useState('list');
  const [store, setStore] = useState(settings.defaultStore);
  const [date, setDate] = useState(todayISO());

  useEffect(() => {
    if (open) {
      setText('');
      setItems(null);
      setMode('list');
      setStore(settings.defaultStore);
      setDate(todayISO());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const analyze = () => {
    const parsed = parseReceiptText(text, products);
    if (!parsed.length) {
      toast('Não encontrei itens no texto. Use uma linha por item.', 'warning');
      return;
    }
    setItems(parsed);
  };

  const patch = (key, changes) => setItems(items.map((it) => (it.key === key ? { ...it, ...changes } : it)));
  const included = items ? items.filter((i) => i.included) : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Importar recibo ou lista em lote"
      footer={
        items ? (
          <>
            <button className="btn-secondary" onClick={() => setItems(null)}>
              Voltar ao texto
            </button>
            <button
              className="btn-primary"
              disabled={!included.length}
              onClick={() => {
                importItems({ items, mode, store, date });
                onClose();
              }}
            >
              <FileUp size={16} /> Importar {included.length} item(ns)
            </button>
          </>
        ) : (
          <>
            <button className="btn-secondary" onClick={() => setText(SAMPLE)}>
              Usar exemplo
            </button>
            <button className="btn-primary" disabled={!text.trim()} onClick={analyze}>
              <Wand2 size={16} /> Analisar texto
            </button>
          </>
        )
      }
    >
      {!items ? (
        <div>
          <p className="mb-2 text-sm text-stone-600 dark:text-stone-300">
            Cole o texto do recibo ou da lista, um item por linha. Formatos aceitos: <code>Arroz 5kg - 24.90</code>,{' '}
            <code>Leite Integral 12x 4.50</code>, <code>2x Banana 30</code>. O preço é tratado como preço unitário.
          </p>
          <textarea
            className="input min-h-[200px] font-mono"
            placeholder={SAMPLE}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      ) : (
        <div>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <label className="label">O que fazer com os itens?</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['list', 'Adicionar à lista ativa', 'Usa os preços como estimativa.'],
                  ['receipt', 'Registrar como compra feita', 'Salva no histórico de preços e na despensa.'],
                ].map(([id, title, hint]) => (
                  <button
                    key={id}
                    onClick={() => setMode(id)}
                    className={`rounded-xl border p-3 text-left text-sm transition ${
                      mode === id ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/20' : 'border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    <div className="font-medium">{title}</div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">{hint}</div>
                  </button>
                ))}
              </div>
            </div>
            {mode === 'receipt' && (
              <>
                <div>
                  <label className="label">Supermercado</label>
                  <select className="input" value={store} onChange={(e) => setStore(e.target.value)}>
                    {settings.stores.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Data da compra</label>
                  <input type="date" className="input" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
                </div>
              </>
            )}
          </div>

          <ul className="space-y-2">
            {items.map((it) => (
              <li key={it.key} className={`rounded-xl border p-3 ${it.included ? 'border-stone-200 dark:border-stone-700' : 'border-dashed border-stone-300 opacity-50 dark:border-stone-700'}`}>
                <div className="flex items-center gap-2">
                  <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={it.included} onChange={(e) => patch(it.key, { included: e.target.checked })} aria-label="Incluir item" />
                  <input className="input flex-1" value={it.name} onChange={(e) => patch(it.key, { name: e.target.value, matchId: null })} aria-label="Nome" />
                  <input className="input w-16 text-center" inputMode="decimal" value={it.qty} onChange={(e) => patch(it.key, { qty: parseNumber(e.target.value) || 1 })} aria-label="Quantidade" />
                  <input className="input w-24 text-right" inputMode="decimal" value={it.price} onChange={(e) => patch(it.key, { price: e.target.value })} aria-label="Preço unitário" />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-7 text-xs">
                  {it.matchId ? (
                    <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                      <Link2 size={12} /> Vinculado ao catálogo
                    </span>
                  ) : (
                    <>
                      <span className="badge bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300">Novo produto</span>
                      <select className="rounded-lg border border-stone-300 bg-white px-1.5 py-1 dark:border-stone-700 dark:bg-stone-950" value={it.category} onChange={(e) => patch(it.key, { category: e.target.value })}>
                        {CATEGORIES.map((c) => (
                          <option key={c.id}>{c.id}</option>
                        ))}
                      </select>
                      <select className="rounded-lg border border-stone-300 bg-white px-1.5 py-1 dark:border-stone-700 dark:bg-stone-950" value={it.unit} onChange={(e) => patch(it.key, { unit: e.target.value })}>
                        {UNITS.map((u) => (
                          <option key={u}>{u}</option>
                        ))}
                      </select>
                    </>
                  )}
                  <span className="text-stone-400">“{it.raw}”</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
