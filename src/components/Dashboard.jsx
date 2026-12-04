import { AlertTriangle, ArrowDownRight, ArrowUpRight, Flame, PiggyBank, Receipt, ShoppingCart, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../context/StoreContext';
import { PageHeader, TrendBadge } from './ui';
import { formatPct } from '../utils/formatters';

const LEVEL_STYLE = {
  green: { bar: 'bg-emerald-500', soft: 'bg-emerald-500/35', text: 'text-emerald-700 dark:text-emerald-300', label: 'Dentro do orçamento' },
  yellow: { bar: 'bg-amber-500', soft: 'bg-amber-500/35', text: 'text-amber-700 dark:text-amber-300', label: 'Atenção: orçamento ficando apertado' },
  red: { bar: 'bg-red-500', soft: 'bg-red-500/35', text: 'text-red-700 dark:text-red-300', label: 'Limite quase estourado ou ultrapassado' },
};

function StatCard({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className="card p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-stone-500 dark:text-stone-400">
        <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${tone}`}>
          <Icon size={15} />
        </span>
        {label}
      </div>
      <div className="text-xl font-bold tracking-tight sm:text-2xl">{value}</div>
      {hint && <div className="mt-1 text-xs text-stone-500 dark:text-stone-400">{hint}</div>}
    </div>
  );
}

export default function Dashboard({ onOpenSettings, onGoList, onOpenProduct }) {
  const { totals, level, monthly, categoryData, inflation, products, productStats, money, settings } = useStore();
  const st = LEVEL_STYLE[level];
  const spentW = Math.min(100, totals.spentPercent);
  const pendW = Math.max(0, Math.min(100 - spentW, (totals.pendingEstimate / (totals.budget || 1)) * 100));
  const axisColor = '#8a8279';

  const movers = products
    .map((p) => ({ p, s: productStats.get(p.id) }))
    .filter((x) => x.s && x.s.trend !== 'none' && x.s.trend !== 'stable');
  const ups = movers.filter((x) => x.s.trend === 'up').sort((a, b) => b.s.pct - a.s.pct).slice(0, 3);
  const downs = movers.filter((x) => x.s.trend === 'down').sort((a, b) => a.s.pct - b.s.pct).slice(0, 3);

  return (
    <div>
      <PageHeader title="Painel financeiro" subtitle="Seu orçamento do mês, para onde o dinheiro vai e como os preços se movem.">
        <button className="btn-secondary" onClick={onOpenSettings}>
          <Wallet size={16} /> Definir orçamento
        </button>
      </PageHeader>

      {level !== 'green' && totals.budget > 0 && (
        <div className={`mb-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${level === 'red' ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200' : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200'}`}>
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>
            {level === 'red'
              ? `A projeção do mês (${money(totals.projected)}) está em ${formatPct(totals.percent, false)} do orçamento. Revise os itens pendentes da lista.`
              : `A projeção do mês já usa ${formatPct(totals.percent, false)} do orçamento. Acompanhe os itens pendentes.`}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Wallet} label="Orçamento mensal" value={money(totals.budget)} hint="Definido nas configurações" tone="bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300" />
        <StatCard icon={Receipt} label="Total estimado da lista" value={money(totals.estimatedTotal)} hint={`${totals.pendingEstimate > 0 ? money(totals.pendingEstimate) + ' ainda pendente' : 'Tudo no carrinho'}`} tone="bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300" />
        <StatCard icon={ShoppingCart} label="Total já gasto" value={money(totals.spentMonth)} hint={`Carrinho ${money(totals.cartTotal)} · fechado no mês ${money(totals.archivedMonth)}`} tone="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" />
        <StatCard icon={PiggyBank} label="Saldo restante" value={money(totals.remaining)} hint={totals.remaining < 0 ? 'Orçamento ultrapassado' : 'Orçamento − gasto'} tone={totals.remaining < 0 ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'} />
      </div>

      <div className="card mt-4 p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold">Uso do orçamento (projeção do mês)</div>
          <div className={`text-sm font-semibold ${st.text}`}>
            {formatPct(totals.percent, false)} · {st.label}
          </div>
        </div>
        <div
          className="flex h-4 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800"
          role="progressbar"
          aria-valuenow={Math.round(totals.percent)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className={`${st.bar} transition-all duration-500`} style={{ width: `${spentW}%` }} />
          <div className={`${st.soft} transition-all duration-500`} style={{ width: `${pendW}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
          <span className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${st.bar}`} /> Já gasto {money(totals.spentMonth)}</span>
          <span className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${st.soft}`} /> Pendente na lista {money(totals.pendingEstimate)}</span>
          <span>Verde &lt; 75% · Amarelo 75–95% · Vermelho &gt; 95%</span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <div className="card p-4 lg:col-span-3">
          <div className="mb-3 text-sm font-semibold">Evolução de gastos mensais</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#a8a29e33" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={56} />
                <Tooltip formatter={(v) => [money(v), 'Gasto']} cursor={{ fill: '#a8a29e22' }} contentStyle={{ borderRadius: 12, border: '1px solid #d6d3d1', fontSize: 13 }} />
                <Bar dataKey="total" fill="#1f7d4b" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-4 lg:col-span-2">
          <div className="mb-3 text-sm font-semibold">Gastos por categoria (6 meses)</div>
          {categoryData.length === 0 ? (
            <p className="py-16 text-center text-sm text-stone-500">Finalize uma compra para ver a distribuição.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={2} stroke="none">
                    {categoryData.map((c) => (
                      <Cell key={c.name} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, n) => [money(v), n]} contentStyle={{ borderRadius: 12, border: '1px solid #d6d3d1', fontSize: 13 }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <div className="card p-4 lg:col-span-2">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Flame size={16} className="text-orange-500" /> Inflação pessoal
          </div>
          {inflation.pct === null ? (
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Registre preços em dois meses seguidos para calcular a variação da sua cesta.
            </p>
          ) : (
            <>
              <div className={`flex items-center gap-2 text-3xl font-bold ${inflation.pct > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {inflation.pct > 0 ? <ArrowUpRight size={28} /> : <ArrowDownRight size={28} />}
                {formatPct(inflation.pct)}
              </div>
              <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
                Sua cesta ficou {inflation.pct > 0 ? 'mais cara' : 'mais barata'} em relação ao mês anterior
                (preço médio dos últimos 30 dias vs. os 30 dias anteriores).
              </p>
              <p className="mt-1 text-xs text-stone-500">Baseado em {inflation.count} produto(s) com preços nos dois períodos.</p>
            </>
          )}
        </div>
        <div className="card p-4 lg:col-span-3">
          <div className="mb-3 text-sm font-semibold">Maiores variações de preço</div>
          {ups.length === 0 && downs.length === 0 ? (
            <p className="text-sm text-stone-500">Sem variações relevantes registradas ainda.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {[['Subiram', ups], ['Baixaram', downs]].map(([title, arr]) => (
                <div key={title}>
                  <div className="mb-1.5 text-xs font-medium text-stone-500 dark:text-stone-400">{title}</div>
                  <ul className="space-y-1.5">
                    {arr.length === 0 && <li className="text-sm text-stone-400">—</li>}
                    {arr.map(({ p, s }) => (
                      <li key={p.id}>
                        <button onClick={() => onOpenProduct(p.id)} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800">
                          <span className="truncate">{p.name}</span>
                          <TrendBadge stats={s} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <button className="btn-primary" onClick={onGoList}>
          <ShoppingCart size={16} /> Ir para a lista de compras
        </button>
      </div>
    </div>
  );
}
