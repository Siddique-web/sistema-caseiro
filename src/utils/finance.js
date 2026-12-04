// Calculos financeiros e analiticos (puros, sem dependencia de React).
import { addDays, categoryColor, lastMonthKeys, monthKey, monthLabel, todayISO } from './formatters';

export function sortedPrices(product) {
  return [...(product.prices || [])].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function getPriceStats(product) {
  const sorted = sortedPrices(product);
  if (!sorted.length) {
    return { latest: null, prev: null, pct: 0, trend: 'none', cheapest: null, bestByStore: {}, avg: 0, lowest: null };
  }
  const latest = sorted[sorted.length - 1];
  let prev = null;
  for (let i = sorted.length - 2; i >= 0; i--) {
    if (sorted[i].store === latest.store) {
      prev = sorted[i];
      break;
    }
  }
  if (!prev && sorted.length > 1) prev = sorted[sorted.length - 2];
  const pct = prev && prev.price > 0 ? ((latest.price - prev.price) / prev.price) * 100 : 0;
  const trend = !prev ? 'none' : pct > 1 ? 'up' : pct < -1 ? 'down' : 'stable';
  const bestByStore = {};
  sorted.forEach((e) => {
    bestByStore[e.store] = e;
  });
  const cheapest = Object.values(bestByStore).reduce((m, e) => (!m || e.price < m.price ? e : m), null);
  const lowest = sorted.reduce((m, e) => (!m || e.price < m.price ? e : m), null);
  const avg = sorted.reduce((s, e) => s + e.price, 0) / sorted.length;
  return { latest, prev, pct, trend, cheapest, bestByStore, avg, lowest };
}

export function computeTotals(state) {
  const nowKey = monthKey(todayISO());
  let estimatedTotal = 0;
  let cartTotal = 0;
  let pendingEstimate = 0;
  let checkedCount = 0;
  state.list.forEach((it) => {
    const est = (it.estPrice || 0) * (it.qty || 0);
    estimatedTotal += est;
    if (it.checked) {
      checkedCount += 1;
      cartTotal += (it.paidPrice ?? it.estPrice ?? 0) * (it.qty || 0);
    } else {
      pendingEstimate += est;
    }
  });
  const archivedMonth = state.history
    .filter((h) => monthKey(h.date) === nowKey)
    .reduce((s, h) => s + h.total, 0);
  const budget = Number(state.settings.budget) || 0;
  const spentMonth = archivedMonth + cartTotal;
  const projected = spentMonth + pendingEstimate;
  return {
    estimatedTotal,
    cartTotal,
    pendingEstimate,
    checkedCount,
    archivedMonth,
    budget,
    spentMonth,
    projected,
    remaining: budget - spentMonth,
    percent: budget > 0 ? (projected / budget) * 100 : 0,
    spentPercent: budget > 0 ? (spentMonth / budget) * 100 : 0,
  };
}

export function budgetLevel(percent) {
  if (percent > 95) return 'red';
  if (percent >= 75) return 'yellow';
  return 'green';
}

export function monthlySeries(state, n = 6) {
  const keys = lastMonthKeys(n);
  const map = Object.fromEntries(keys.map((k) => [k, 0]));
  state.history.forEach((h) => {
    const k = monthKey(h.date);
    if (k in map) map[k] += h.total;
  });
  const nowKey = keys[keys.length - 1];
  state.list.forEach((it) => {
    if (it.checked) map[nowKey] += (it.paidPrice ?? it.estPrice ?? 0) * it.qty;
  });
  return keys.map((k) => ({ key: k, label: monthLabel(k), total: Math.round(map[k] * 100) / 100 }));
}

export function categorySeries(state, n = 6) {
  const keys = new Set(lastMonthKeys(n));
  const totals = {};
  state.history.forEach((h) => {
    if (!keys.has(monthKey(h.date))) return;
    h.items.forEach((it) => {
      totals[it.category] = (totals[it.category] || 0) + it.qty * it.price;
    });
  });
  const byId = Object.fromEntries(state.products.map((p) => [p.id, p]));
  state.list.forEach((it) => {
    if (!it.checked) return;
    const p = byId[it.productId];
    if (!p) return;
    totals[p.category] = (totals[p.category] || 0) + it.qty * (it.paidPrice ?? it.estPrice ?? 0);
  });
  return Object.entries(totals)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100, color: categoryColor(name) }))
    .sort((a, b) => b.value - a.value);
}

// Inflacao pessoal: preco medio dos ultimos 30 dias vs. os 30 dias anteriores, por produto.
export function computeInflation(products, todayStr = todayISO()) {
  const cut1 = addDays(todayStr, -30);
  const cut2 = addDays(todayStr, -60);
  let sumA = 0;
  let sumB = 0;
  let count = 0;
  products.forEach((p) => {
    const a = (p.prices || []).filter((e) => e.date > cut1 && e.date <= todayStr);
    const b = (p.prices || []).filter((e) => e.date > cut2 && e.date <= cut1);
    if (!a.length || !b.length) return;
    sumA += a.reduce((s, e) => s + e.price, 0) / a.length;
    sumB += b.reduce((s, e) => s + e.price, 0) / b.length;
    count += 1;
  });
  return { pct: sumB > 0 ? ((sumA - sumB) / sumB) * 100 : null, count };
}
