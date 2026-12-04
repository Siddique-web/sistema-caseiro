import { useMemo, useState } from 'react';
import { Check, FileUp, Minus, Plus, Printer, Search, ShoppingCart, Sparkles, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EmptyState, Modal, PageHeader } from './ui';
import { CATEGORIES, categoryColor, formatDate, formatQty, parseNumber, todayISO } from '../utils/formatters';

const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'pending', label: 'Pendentes' },
  { id: 'cart', label: 'No carrinho' },
];

function groupByCategory(rows) {
  const order = CATEGORIES.map((c) => c.id);
  const groups = {};
  rows.forEach((r) => {
    const cat = r.product.category;
    (groups[cat] = groups[cat] || []).push(r);
  });
  return Object.entries(groups).sort(([a], [b]) => {
    const ia = order.indexOf(a) === -1 ? 99 : order.indexOf(a);
    const ib = order.indexOf(b) === -1 ? 99 : order.indexOf(b);
    return ia - ib;
  });
}

function useRows() {
  const { list, productsById } = useStore();
  return useMemo(
    () => list.map((item) => ({ item, product: productsById.get(item.productId) })).filter((r) => r.product),
    [list, productsById]
  );
}

export function PrintView() {
  const { totals, money, settings } = useStore();
  const rows = useRows();
  const groups = groupByCategory(rows);
  return (
    <div className="hidden p-6 text-black print:block">
      <h1 className="text-2xl font-bold">Lista de compras</h1>
      <p className="mb-4 text-sm">
        SmartPantry &amp; Market · {formatDate(todayISO())} · Moeda: {settings.currency}
      </p>
      {groups.map(([cat, items]) => (
        <div key={cat} className="mb-4 break-inside-avoid">
          <h2 className="mb-1 border-b border-black text-sm font-bold">{cat}</h2>
          <table className="w-full text-sm">
            <tbody>
              {items.map(({ item, product }) => (
                <tr key={item.id}>
                  <td className="w-8 py-1">
                    <span className="inline-block h-4 w-4 border border-black align-middle">{item.checked ? '✓' : ''}</span>
                  </td>
                  <td className="py-1">
                    {product.name}
                    {product.brand ? ` (${product.brand})` : ''}
                  </td>
                  <td className="py-1 text-right">
                    {formatQty(item.qty)} {product.unit}
                  </td>
                  <td className="py-1 text-right">{money(item.estPrice)}</td>
                  <td className="py-1 text-right font-medium">{money(item.estPrice * item.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <p className="mt-4 text-right text-lg font-bold">Total estimado: {money(totals.estimatedTotal)}</p>
      {rows.length === 0 && <p>Lista vazia.</p>}
    </div>
  );
}

function ItemRow({ row, confirming, setConfirming }) {
  const { settings, money, updateListItem, removeListItem, checkItem, uncheckItem } = useStore();
  const { item, product } = row;
  const step = product.unit === 'kg' || product.unit === 'L' ? 0.5 : 1;
  const minQty = step;
  const [price, setPrice] = useState('');
  const [store, setStore] = useState(settings.defaultStore);
  const open = confirming === item.id;

  const startConfirm = () => {
    if (item.checked) {
      uncheckItem(item.id);
      return;
    }
    setPrice(String(item.estPrice || ''));
    setStore(settings.defaultStore);
    setConfirming(item.id);
  };

  const confirm = (usePrice) => {
    const value = usePrice === undefined ? parseNumber(price) : usePrice;
    checkItem(item.id, { price: value, store });
    setConfirming(null);
  };

  return (
    <li className={`border-b border-stone-100 last:border-0 dark:border-stone-800 ${item.checked ? 'bg-brand-50/60 dark:bg-brand-900/10' : ''}`}>
      <div className="flex items-center gap-3 px-3 py-3">
        <button
          onClick={startConfirm}
          aria-label={item.checked ? 'Remover do carrinho' : 'Colocar no carrinho'}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition ${
            item.checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-stone-300 text-transparent hover:border-brand-500 dark:border-stone-600'
          }`}
        >
          <Check size={17} />
        </button>
        <div className="min-w-0 flex-1">
          <div className={`truncate text-sm font-medium ${item.checked ? 'text-stone-500 line-through' : ''}`}>{product.name}</div>
          <div className="truncate text-xs text-stone-500 dark:text-stone-400">
            {item.checked
              ? `Pago ${money(item.paidPrice)} / ${product.unit}${item.store ? ' · ' + item.store : ''}`
              : `${product.brand ? product.brand + ' · ' : ''}${money(item.estPrice)} / ${product.unit}`}
          </div>
        </div>
        <div className="flex items-center rounded-lg border border-stone-200 dark:border-stone-700">
          <button className="px-2 py-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-white" aria-label="Diminuir" onClick={() => updateListItem(item.id, { qty: Math.max(minQty, item.qty - step) })}>
            <Minus size={14} />
          </button>
          <span className="min-w-[2.6rem] text-center text-sm font-medium tabular-nums">
            {formatQty(item.qty)}
            <span className="ml-0.5 text-[10px] text-stone-400">{product.unit}</span>
          </span>
          <button className="px-2 py-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-white" aria-label="Aumentar" onClick={() => updateListItem(item.id, { qty: item.qty + step })}>
            <Plus size={14} />
          </button>
        </div>
        <div className="w-24 text-right text-sm font-semibold tabular-nums">{money((item.checked ? item.paidPrice : item.estPrice) * item.qty)}</div>
        <button className="btn-ghost hidden sm:inline-flex" aria-label="Remover item" onClick={() => removeListItem(item.id)}>
          <Trash2 size={16} />
        </button>
      </div>
      {open && (
        <div className="mx-3 mb-3 rounded-xl border border-brand-300 bg-brand-50 p-3 dark:border-brand-800 dark:bg-brand-900/20">
          <div className="mb-2 text-xs font-medium text-brand-800 dark:text-brand-200">Confirmar preço na prateleira</div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Preço pago (por {product.unit})</label>
              <input
                className="input"
                inputMode="decimal"
                autoFocus
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && confirm()}
              />
            </div>
            <div>
              <label className="label">Supermercado</label>
              <select className="input" value={store} onChange={(e) => setStore(e.target.value)}>
                {settings.stores.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => confirm()}>
              <Check size={16} /> Confirmar
            </button>
            <button className="btn-secondary" onClick={() => confirm(item.estPrice)}>
              Usar estimado ({money(item.estPrice)})
            </button>
            <button className="btn-ghost" onClick={() => setConfirming(null)}>
              <X size={16} /> Cancelar
            </button>
          </div>
        </div>
      )}
      <div className="px-3 pb-2 sm:hidden">
        {!open && (
          <button className="text-xs text-stone-400 underline" onClick={() => removeListItem(item.id)}>
            remover
          </button>
        )}
      </div>
    </li>
  );
}

export default function ActiveList({ onOpenImport, onOpenSuggest, onNewProduct }) {
  const { products, list, totals, money, addToList, finalizePurchase, clearList, toast } = useStore();
  const rows = useRows();
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [addId, setAddId] = useState('');

  const filtered = rows.filter((r) => {
    if (filter === 'pending' && r.item.checked) return false;
    if (filter === 'cart' && !r.item.checked) return false;
    if (query && !r.product.name.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });
  const groups = groupByCategory(filtered);
  const available = products.filter((p) => !list.some((i) => i.productId === p.id)).sort((a, b) => a.name.localeCompare(b.name));
  const diff = rows.filter((r) => r.item.checked).reduce((s, r) => s + (r.item.paidPrice - r.item.estPrice) * r.item.qty, 0);
  const pendingCount = rows.filter((r) => !r.item.checked).length;

  return (
    <div className="pb-44 md:pb-28">
      <PageHeader title="Lista de compras" subtitle={`${rows.length} item(ns) · ${totals.checkedCount} no carrinho · ${pendingCount} pendente(s)`}>
        <button className="btn-secondary" onClick={onOpenSuggest}>
          <Sparkles size={16} /> Gerar sugestão inteligente
        </button>
        <button className="btn-secondary" onClick={onOpenImport}>
          <FileUp size={16} /> Importar recibo/lista
        </button>
        <button className="btn-secondary" onClick={() => window.print()} aria-label="Imprimir lista">
          <Printer size={16} /> Imprimir / PDF
        </button>
      </PageHeader>

      <div className="card mb-4 p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input className="input pl-9" placeholder="Buscar na lista…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="flex rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  filter === f.id ? 'bg-white shadow-sm dark:bg-stone-700' : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 flex gap-2">
          <select className="input flex-1" value={addId} onChange={(e) => setAddId(e.target.value)} aria-label="Adicionar produto do catálogo">
            <option value="">Adicionar produto do catálogo…</option>
            {available.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            className="btn-primary"
            disabled={!addId}
            onClick={() => {
              addToList(addId);
              setAddId('');
            }}
          >
            <Plus size={16} /> Adicionar
          </button>
          <button className="btn-secondary" onClick={onNewProduct}>
            Novo produto
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Sua lista está vazia"
          text="Adicione itens do catálogo, gere uma sugestão com base no seu consumo ou importe um recibo."
          action={
            <button className="btn-primary" onClick={onOpenSuggest}>
              <Sparkles size={16} /> Gerar sugestão inteligente
            </button>
          }
        />
      ) : groups.length === 0 ? (
        <EmptyState title="Nada encontrado" text="Nenhum item corresponde ao filtro ou à busca." />
      ) : (
        <div className="space-y-4">
          {groups.map(([cat, items]) => (
            <section key={cat} className="card overflow-hidden">
              <header className="flex items-center justify-between border-b border-stone-100 bg-stone-50 px-4 py-2 dark:border-stone-800 dark:bg-stone-900/60">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: categoryColor(cat) }} />
                  {cat}
                </div>
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {money(items.reduce((s, r) => s + (r.item.checked ? r.item.paidPrice : r.item.estPrice) * r.item.qty, 0))}
                </span>
              </header>
              <ul>
                {items.map((r) => (
                  <ItemRow key={r.item.id} row={r} confirming={confirming} setConfirming={setConfirming} />
                ))}
              </ul>
            </section>
          ))}
          <div className="text-right">
            <button
              className="text-xs text-stone-500 underline hover:text-red-600"
              onClick={() => {
                if (window.confirm('Remover todos os itens da lista?')) clearList();
              }}
            >
              Limpar lista inteira
            </button>
          </div>
        </div>
      )}

      {/* Rodape fixo: total real */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95 md:bottom-0 md:left-64 print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="text-xs text-stone-500 dark:text-stone-400">
              Total real no carrinho · {totals.checkedCount} item(ns)
            </div>
            <div className="text-xl font-bold tabular-nums">{money(totals.cartTotal)}</div>
            <div className="truncate text-xs text-stone-500 dark:text-stone-400">
              Falta ~{money(totals.pendingEstimate)} · lista total {money(totals.estimatedTotal)}
            </div>
          </div>
          <button
            className="btn-primary shrink-0 px-5"
            onClick={() => {
              if (!totals.checkedCount) {
                toast('Marque ao menos um item como comprado para finalizar', 'warning');
                return;
              }
              setFinishOpen(true);
            }}
          >
            <Check size={16} /> Finalizar compra
          </button>
        </div>
      </div>

      <Modal
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        title="Finalizar compra do mês"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setFinishOpen(false)}>
              Voltar
            </button>
            <button
              className="btn-primary"
              onClick={() => {
                finalizePurchase();
                setFinishOpen(false);
              }}
            >
              <Check size={16} /> Confirmar e arquivar
            </button>
          </>
        }
      >
        <ul className="space-y-2 text-sm">
          <li className="flex justify-between">
            <span>Itens comprados</span>
            <strong>{totals.checkedCount}</strong>
          </li>
          <li className="flex justify-between">
            <span>Total pago</span>
            <strong>{money(totals.cartTotal)}</strong>
          </li>
          <li className="flex justify-between">
            <span>{diff <= 0 ? 'Economia vs. estimado' : 'Acima do estimado'}</span>
            <strong className={diff <= 0 ? 'text-emerald-600' : 'text-red-600'}>{money(Math.abs(diff))}</strong>
          </li>
        </ul>
        <p className="mt-4 text-sm text-stone-600 dark:text-stone-300">
          Os preços pagos serão salvos no histórico de cada produto, a data da última compra será atualizada para as
          previsões e a compra será arquivada. {pendingCount > 0 && `Os ${pendingCount} item(ns) pendente(s) continuam na lista para o próximo ciclo.`}
        </p>
      </Modal>
    </div>
  );
}
