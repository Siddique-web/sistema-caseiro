import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../context/StoreContext';
import { Modal, TrendBadge } from './ui';
import { CATEGORIES, UNITS, formatDate, parseNumber, todayISO } from '../utils/formatters';
import { sortedPrices } from '../utils/finance';

const EMPTY = { name: '', category: CATEGORIES[0].id, unit: 'un', brand: '', minStock: 1, freqDays: 14, initialPrice: '' };

export default function ProductModal({ open, productId, onClose }) {
  const { productsById, settings, addProduct, updateProduct, deleteProduct, addPriceEntry, removePriceEntry, productStats, money, toast } = useStore();
  const product = productId ? productsById.get(productId) : null;
  const [form, setForm] = useState(EMPTY);
  const [tab, setTab] = useState('data');
  const [entry, setEntry] = useState({ date: todayISO(), price: '', store: settings.defaultStore });

  useEffect(() => {
    if (!open) return;
    setTab('data');
    setEntry({ date: todayISO(), price: '', store: settings.defaultStore });
    if (product) {
      setForm({
        name: product.name,
        category: product.category,
        unit: product.unit,
        brand: product.brand || '',
        minStock: product.minStock,
        freqDays: product.freqDays,
        initialPrice: '',
      });
    } else {
      setForm({ ...EMPTY, initialPrice: '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, productId]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const stats = product ? productStats.get(product.id) : null;
  const history = product ? sortedPrices(product) : [];
  const chartData = history.map((e) => ({ date: e.date.slice(5), price: e.price, store: e.store }));

  const save = () => {
    if (!form.name.trim()) {
      toast('Informe o nome do produto', 'warning');
      return;
    }
    const base = {
      name: form.name.trim(),
      category: form.category,
      unit: form.unit,
      brand: form.brand.trim(),
      minStock: Math.max(0, parseNumber(form.minStock)),
      freqDays: Math.max(1, Math.round(parseNumber(form.freqDays)) || 14),
    };
    if (product) {
      updateProduct(product.id, base);
      toast('Produto atualizado');
    } else {
      addProduct({ ...base, initialPrice: parseNumber(form.initialPrice), initialStore: entry.store });
    }
    onClose();
  };

  const addEntry = () => {
    const price = parseNumber(entry.price);
    if (price <= 0) {
      toast('Informe um preço válido', 'warning');
      return;
    }
    addPriceEntry(product.id, { date: entry.date, price, store: entry.store });
    setEntry({ ...entry, price: '' });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={product ? `Editar: ${product.name}` : 'Novo produto'}
      footer={
        <>
          {product && (
            <button
              className="btn-ghost mr-auto text-red-600"
              onClick={() => {
                if (window.confirm(`Excluir "${product.name}" e todo o histórico de preços?`)) {
                  deleteProduct(product.id);
                  onClose();
                }
              }}
            >
              <Trash2 size={16} /> Excluir
            </button>
          )}
          <button className="btn-secondary" onClick={onClose}>
            Fechar
          </button>
          <button className="btn-primary" onClick={save}>
            Salvar produto
          </button>
        </>
      }
    >
      {product && (
        <div className="mb-4 flex rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
          {[
            ['data', 'Dados'],
            ['prices', `Histórico de preços (${history.length})`],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium ${tab === id ? 'bg-white shadow-sm dark:bg-stone-700' : 'text-stone-500 dark:text-stone-400'}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="label">Nome</label>
            <input className="input" value={form.name} onChange={set('name')} autoFocus placeholder="Ex.: Arroz 5kg" />
          </div>
          <div>
            <label className="label">Categoria</label>
            <select className="input" value={form.category} onChange={set('category')}>
              {CATEGORIES.map((c) => (
                <option key={c.id}>{c.id}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Unidade de medida</label>
            <select className="input" value={form.unit} onChange={set('unit')}>
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="label">Marca preferida</label>
            <input className="input" value={form.brand} onChange={set('brand')} placeholder="Opcional" />
          </div>
          <div>
            <label className="label">Estoque mínimo desejado</label>
            <input className="input" inputMode="decimal" value={form.minStock} onChange={set('minStock')} />
          </div>
          <div>
            <label className="label">Frequência média de compra (dias)</label>
            <input className="input" inputMode="numeric" value={form.freqDays} onChange={set('freqDays')} />
          </div>
          {!product && (
            <>
              <div>
                <label className="label">Preço atual (opcional)</label>
                <input className="input" inputMode="decimal" value={form.initialPrice} onChange={set('initialPrice')} placeholder="0,00" />
              </div>
              <div>
                <label className="label">Supermercado</label>
                <select className="input" value={entry.store} onChange={(e) => setEntry({ ...entry, store: e.target.value })}>
                  {settings.stores.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>
      )}

      {product && tab === 'prices' && (
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <TrendBadge stats={stats} />
            {stats?.cheapest && (
              <span className="text-stone-600 dark:text-stone-300">
                Menor preço atual: <strong>{money(stats.cheapest.price)}</strong> no {stats.cheapest.store}
              </span>
            )}
          </div>
          {chartData.length > 1 && (
            <div className="mb-4 h-44">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#a8a29e33" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#8a8279', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#8a8279', fontSize: 11 }} axisLine={false} tickLine={false} width={52} domain={['auto', 'auto']} />
                  <Tooltip formatter={(v, n, p) => [money(v), p.payload.store]} contentStyle={{ borderRadius: 12, border: '1px solid #d6d3d1', fontSize: 13 }} />
                  <Line type="monotone" dataKey="price" stroke="#1f7d4b" strokeWidth={2.5} dot={{ r: 2.5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mb-4 grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
            <div>
              <label className="label">Data</label>
              <input type="date" className="input" value={entry.date} max={todayISO()} onChange={(e) => setEntry({ ...entry, date: e.target.value })} />
            </div>
            <div>
              <label className="label">Preço unit.</label>
              <input className="input" inputMode="decimal" value={entry.price} onChange={(e) => setEntry({ ...entry, price: e.target.value })} placeholder="0,00" onKeyDown={(e) => e.key === 'Enter' && addEntry()} />
            </div>
            <div>
              <label className="label">Supermercado</label>
              <select className="input" value={entry.store} onChange={(e) => setEntry({ ...entry, store: e.target.value })}>
                {settings.stores.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <button className="btn-primary" onClick={addEntry} aria-label="Registrar preço">
              <Plus size={16} />
            </button>
          </div>
          <ul className="max-h-60 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200 dark:divide-stone-800 dark:border-stone-700">
            {[...history].reverse().map((e) => (
              <li key={e.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>
                  {formatDate(e.date)} · <span className="text-stone-500 dark:text-stone-400">{e.store}</span>
                </span>
                <span className="flex items-center gap-2 font-medium tabular-nums">
                  {money(e.price)}
                  <button className="text-stone-400 hover:text-red-600" aria-label="Remover registro" onClick={() => removePriceEntry(product.id, e.id)}>
                    <Trash2 size={14} />
                  </button>
                </span>
              </li>
            ))}
            {history.length === 0 && <li className="px-3 py-4 text-center text-sm text-stone-500">Nenhum preço registrado.</li>}
          </ul>
        </div>
      )}
    </Modal>
  );
}
