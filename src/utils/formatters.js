// Utilitarios de formatacao, datas, categorias e moedas.

export const CATEGORIES = [
  { id: 'Hortifrúti', color: '#2c9c5f' },
  { id: 'Açougue/Proteínas', color: '#d9483b' },
  { id: 'Mercearia', color: '#d99a1f' },
  { id: 'Laticínios', color: '#3b82c4' },
  { id: 'Limpeza', color: '#14a3a8' },
  { id: 'Higiene', color: '#8b5cc6' },
  { id: 'Bebidas', color: '#d6538c' },
];

export const UNITS = ['un', 'kg', 'g', 'L', 'ml', 'pct'];

export const CURRENCIES = [
  { code: 'MT', label: 'Metical (MT)', symbol: 'MT', suffix: true },
  { code: 'R$', label: 'Real (R$)', symbol: 'R$', suffix: false },
  { code: '$', label: 'Dólar ($)', symbol: '$', suffix: false },
  { code: '€', label: 'Euro (€)', symbol: '€', suffix: false },
];

export const DEFAULT_STORES = ['Shoprite', 'Spar', 'Choppies'];

export function categoryColor(cat) {
  const c = CATEGORIES.find((x) => x.id === cat);
  return c ? c.color : '#78716c';
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function toISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO() {
  return toISO(new Date());
}

export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function daysBetween(a, b) {
  return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
}

export function monthKey(iso) {
  return iso.slice(0, 7);
}

export function lastMonthKeys(n, todayStr = todayISO()) {
  const [y, m] = todayStr.split('-').map(Number);
  const keys = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('pt-PT', { month: 'short' });
  return s.replace('.', '');
}

export function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso + 'T12:00:00').toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMoney(value, currencyCode = 'MT') {
  const n = Number(value) || 0;
  const str = new Intl.NumberFormat('pt-PT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  const cur = CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[0];
  return cur.suffix ? `${str} ${cur.symbol}` : `${cur.symbol} ${str}`;
}

export function formatPct(value, withSign = true) {
  const n = Number(value) || 0;
  const s = Math.abs(n).toFixed(1).replace('.', ',');
  if (!withSign) return `${s}%`;
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${s}%`;
}

export function formatQty(q) {
  const n = Number(q) || 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace('.', ',');
}

export function parseNumber(v) {
  if (typeof v === 'number') return v;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export function normalizeText(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function downloadFile(filename, content, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function toCSV(rows, delimiter = ';') {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /["\n\r]/.test(s) || s.includes(delimiter) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(esc).join(delimiter)).join('\r\n');
}
