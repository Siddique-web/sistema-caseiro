import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Tags, Trophy } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EmptyState, PageHeader, TrendBadge } from './ui';
import { CATEGORIES, categoryColor, formatDate } from '../utils/formatters';

export default function Catalog({ onNewProduct, onEditProduct }) {
  const { products, productStats, list, addToList, money } = useStore();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState('name');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => (cat === 'all' || p.category === cat) && (!q || p.name.toLowerCase().includes(q) || (p.brand || '').toLowerCase().includes(q)))
      .map((p) => ({ p, s: productStats.get(p.id) }))
      .sort((a, b) => {
        if (sort === 'up') return b.s.pct - a.s.pct;
        if (sort === 'down') return a.s.pct - b.s.pct;
        if (sort === 'price') return (b.s.latest?.price || 0) - (a.s.latest?.price || 0);
        return a.p.name.localeCompare(b.p.name);
      });
  }, [products, productStats, query, cat, sort]);

  return (
    <div>
      <PageHeader title="Catálogo de produtos" subtitle={`${products.length} produtos com histórico de preços por supermercado`}>
        <button className="btn-primary" onClick={onNewProduct}>
          <Plus size={16} /> Novo produto
        </button>
      </PageHeader>

      <div className="card mb-4 flex flex-col gap-2 p-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input className="input pl-9" placeholder="Buscar por nome ou marca…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select className="input sm:w-52" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filtrar por categoria">
          <option value="all">Todas as categorias</option>
          {CATEGORIES.map((c) => (
            <option key={c.id}>{c.id}</option>
          ))}
        </select>
        <select className="input sm:w-48" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar">
          <option value="name">Ordem alfabética</option>
          <option value="up">Maior alta</option>
          <option value="down">Maior queda</option>
          <option value="price">Maior preço</option>
        </select>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Tags}
          title="Nenhum produto encontrado"
          text="Cadastre um produto para acompanhar o preço dele em cada supermercado."
          action={
            <button className="btn-primary" onClick={onNewProduct}>
              <Plus size={16} /> Novo produto
            </button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ p, s }) => {
            const onList = list.some((i) => i.productId === p.id);
            const stores = Object.values(s.bestByStore).sort((a, b) => a.price - b.price);
            return (
              <article key={p.id} className="card flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{p.name}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-stone-500 dark:text-stone-400">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full" style={{ background: categoryColor(p.category) }} />
                        {p.category}
                      </span>
                      {p.brand && <span>{p.brand}</span>}
                      <span>por {p.unit}</span>
                    </div>
                  </div>
                  <button className="btn-ghost" onClick={() => onEditProduct(p.id)} aria-label={`Editar ${p.name}`}>
                    <Pencil size={16} />
                  </button>
                </div>

                <div className="mt-3 flex items-end justify-between gap-2">
                  <div>
                    <div className="text-2xl font-bold tabular-nums">{s.latest ? money(s.latest.price) : '—'}</div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {s.latest ? `${s.latest.store} · ${formatDate(s.latest.date)}` : 'Sem preço registrado'}
                    </div>
                  </div>
                  <TrendBadge stats={s} />
                </div>

                {stores.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {stores.map((e) => {
                      const best = s.cheapest && e.store === s.cheapest.store;
                      return (
                        <li
                          key={e.store}
                          className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                            best ? 'bg-emerald-50 font-semibold text-emerald-800 dark:bg-emerald-900/25 dark:text-emerald-300' : 'bg-stone-50 text-stone-600 dark:bg-stone-800/60 dark:text-stone-300'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            {best && <Trophy size={13} />}
                            {e.store}
                            {best && <span className="font-normal">· menor preço</span>}
                          </span>
                          <span className="tabular-nums">{money(e.price)}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="mt-auto pt-4">
                  <button className={onList ? 'btn-secondary w-full' : 'btn-primary w-full'} disabled={onList} onClick={() => addToList(p.id)}>
                    <Plus size={16} /> {onList ? 'Já está na lista' : 'Adicionar à Lista do Mês'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
