import { Archive, CheckCircle2, CircleAlert, CircleSlash } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EmptyState, PageHeader } from './ui';
import { pantryStatus } from '../utils/smartParser';
import { categoryColor, formatDate } from '../utils/formatters';

const LEVELS = {
  full: { label: 'Cheio', bar: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-300', icon: CheckCircle2 },
  low: { label: 'Acabando', bar: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300', icon: CircleAlert },
  out: { label: 'Acabou', bar: 'bg-red-500', text: 'text-red-700 dark:text-red-300', icon: CircleSlash },
};
const ORDER = { out: 0, low: 1, full: 2 };

export default function Pantry() {
  const { products, list, setPantryLevel } = useStore();
  const rows = products
    .filter((p) => p.lastPurchase)
    .map((p) => ({ p, st: pantryStatus(p) }))
    .sort((a, b) => ORDER[a.st.level] - ORDER[b.st.level] || b.st.ratio - a.st.ratio);

  const counts = rows.reduce((acc, r) => ({ ...acc, [r.st.level]: (acc[r.st.level] || 0) + 1 }), {});

  return (
    <div>
      <PageHeader title="Despensa" subtitle="O que você comprou recentemente e quanto ainda deve ter em casa. Tocar em “Acabou” envia o item para a lista.">
        <div className="flex gap-2 text-xs">
          {Object.entries(LEVELS).map(([k, v]) => (
            <span key={k} className="badge bg-white shadow-sm dark:bg-stone-900">
              <span className={`h-2 w-2 rounded-full ${v.bar}`} /> {v.label}: {counts[k] || 0}
            </span>
          ))}
        </div>
      </PageHeader>

      {rows.length === 0 ? (
        <EmptyState icon={Archive} title="Despensa vazia" text="Finalize uma compra e os itens aparecerão aqui com o nível estimado de estoque." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ p, st }) => {
            const L = LEVELS[st.level];
            const Icon = L.icon;
            const onList = list.some((i) => i.productId === p.id);
            return (
              <article key={p.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{p.name}</h3>
                    <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                      <span className="h-2 w-2 rounded-full" style={{ background: categoryColor(p.category) }} />
                      Comprado em {formatDate(p.lastPurchase)}
                    </div>
                  </div>
                  <span className={`flex items-center gap-1 text-sm font-semibold ${L.text}`}>
                    <Icon size={16} /> {L.label}
                  </span>
                </div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                  <div className={`${L.bar} h-full rounded-full transition-all duration-500`} style={{ width: `${Math.max(st.remaining, st.level === 'out' ? 0 : 6)}%` }} />
                </div>
                <div className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  {st.auto ? `Estimativa: há ${st.daysSince} dias · dura ~${p.freqDays} dias` : 'Nível definido por você'}
                  {onList && <span className="ml-2 font-medium text-brand-700 dark:text-brand-300">· na lista</span>}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {Object.entries(LEVELS).map(([k, v]) => (
                    <button
                      key={k}
                      onClick={() => setPantryLevel(p.id, k)}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                        st.level === k
                          ? 'border-transparent bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                          : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
