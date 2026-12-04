// Dados de demonstracao realistas (gerados de forma deterministica a partir da data atual).
import { DEFAULT_STORES, addDays, todayISO, uid } from '../utils/formatters';

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [nome, categoria, unidade, marca, preco base (MT), frequencia (dias), estoque minimo]
const CATALOG = [
  ['Tomate', 'Hortifrúti', 'kg', '', 85, 7, 1],
  ['Cebola', 'Hortifrúti', 'kg', '', 70, 10, 1],
  ['Batata', 'Hortifrúti', 'kg', '', 65, 10, 2],
  ['Banana', 'Hortifrúti', 'kg', '', 75, 7, 1],
  ['Alface', 'Hortifrúti', 'un', '', 35, 5, 1],
  ['Frango Inteiro', 'Açougue/Proteínas', 'kg', 'Dino', 230, 10, 2],
  ['Carne de Vaca Moída', 'Açougue/Proteínas', 'kg', '', 420, 14, 1],
  ['Ovos (bandeja 30)', 'Açougue/Proteínas', 'pct', '', 330, 14, 1],
  ['Peixe Carapau', 'Açougue/Proteínas', 'kg', '', 260, 14, 1],
  ['Arroz 5kg', 'Mercearia', 'pct', 'Tio Lucas', 380, 30, 1],
  ['Óleo Alimentar 1L', 'Mercearia', 'L', 'Fula', 165, 30, 1],
  ['Açúcar 2kg', 'Mercearia', 'pct', 'Maragra', 150, 30, 1],
  ['Farinha de Milho 5kg', 'Mercearia', 'pct', 'Moagem', 210, 20, 1],
  ['Feijão Nhemba 1kg', 'Mercearia', 'kg', '', 140, 30, 1],
  ['Esparguete 500g', 'Mercearia', 'pct', 'Pasta Bella', 55, 21, 2],
  ['Leite Longa Vida 1L', 'Laticínios', 'L', 'Parmalat', 75, 7, 4],
  ['Iogurte Natural 1L', 'Laticínios', 'L', 'Danone', 110, 10, 1],
  ['Manteiga 250g', 'Laticínios', 'un', 'Rama', 140, 30, 1],
  ['Detergente de Roupa 1kg', 'Limpeza', 'pct', 'Omo', 190, 30, 1],
  ['Lixívia 1L', 'Limpeza', 'L', 'Jik', 70, 30, 1],
  ['Papel Higiénico (4 rolos)', 'Higiene', 'pct', 'Cotton', 150, 21, 1],
  ['Sabonete', 'Higiene', 'un', 'Lux', 35, 14, 3],
  ['Água Mineral 5L', 'Bebidas', 'un', 'Aquarel', 90, 10, 2],
  ['Sumo de Laranja 1L', 'Bebidas', 'L', 'Del Valle', 95, 14, 1],
  ['Refrigerante 2L', 'Bebidas', 'L', 'Coca-Cola', 110, 14, 2],
];

const STORE_FACTOR = { Shoprite: 1.0, Spar: 1.05, Choppies: 0.96 };
const PRICE_OFFSETS = [92, 66, 38, 8]; // ~3 meses de historico em 4 "rondas" de precos
const PURCHASE_OFFSETS = [150, 122, 94, 66, 38, 5];

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function buildSeedData() {
  const rng = mulberry32(20260401);
  const today = todayISO();

  const products = CATALOG.map(([name, category, unit, brand, base, freqDays, minStock]) => {
    const trend = -0.02 + rng() * 0.1; // tendencia por ronda (inflacao ligeira)
    const prices = [];
    PRICE_OFFSETS.forEach((offset, i) => {
      DEFAULT_STORES.forEach((store) => {
        const jitter = Math.floor(rng() * 4);
        const noise = (rng() - 0.5) * 0.06;
        const factor = STORE_FACTOR[store] * (1 + (rng() - 0.5) * 0.06);
        const price = round2(base * (1 + trend * i + noise) * factor);
        prices.push({ id: uid(), date: addDays(today, -(offset - jitter)), price, store });
      });
    });
    return {
      id: uid(),
      name,
      category,
      unit,
      brand,
      minStock,
      freqDays,
      lastPurchase: null,
      pantry: null,
      prices,
      sample: true,
    };
  });

  const priceAt = (product, dateISO, store) => {
    const entries = product.prices.filter((e) => e.store === store).sort((a, b) => (a.date < b.date ? -1 : 1));
    let found = null;
    entries.forEach((e) => {
      if (e.date <= dateISO) found = e;
    });
    return found ? found.price : round2(entries[0].price * 0.95);
  };

  const history = PURCHASE_OFFSETS.map((offset, idx) => {
    const date = addDays(today, -offset);
    const store = DEFAULT_STORES[idx % DEFAULT_STORES.length];
    const items = [];
    products.forEach((p) => {
      const must = idx === 0 && !products.some((q) => q.lastPurchase);
      if (rng() < 0.72 || must) {
        const qty = p.unit === 'kg' || p.unit === 'L' ? 1 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * (p.minStock > 2 ? 4 : 2));
        items.push({
          productId: p.id,
          name: p.name,
          category: p.category,
          unit: p.unit,
          qty,
          price: priceAt(p, date, store),
          store,
        });
        p.lastPurchase = date;
      }
    });
    const total = round2(items.reduce((s, it) => s + it.qty * it.price, 0));
    return { id: uid(), date, total, estimated: total, stores: [store], items, sample: true };
  });

  // Garante que todo produto tenha ao menos uma compra registrada
  products.forEach((p) => {
    if (!p.lastPurchase) p.lastPurchase = addDays(today, -(15 + Math.floor(rng() * 20)));
  });

  // Lista ativa parcial: alguns itens no carrinho e outros pendentes
  const byName = (n) => products.find((p) => p.name === n);
  const listSpec = [
    ['Tomate', 2, true],
    ['Cebola', 1, true],
    ['Leite Longa Vida 1L', 6, true],
    ['Frango Inteiro', 2, false],
    ['Arroz 5kg', 1, false],
    ['Óleo Alimentar 1L', 1, false],
    ['Ovos (bandeja 30)', 1, false],
    ['Papel Higiénico (4 rolos)', 1, false],
    ['Refrigerante 2L', 2, false],
    ['Detergente de Roupa 1kg', 1, false],
  ];
  const list = listSpec.map(([name, qty, checked]) => {
    const p = byName(name);
    const sorted = [...p.prices].sort((a, b) => (a.date < b.date ? -1 : 1));
    const latest = sorted[sorted.length - 1];
    return {
      id: uid(),
      productId: p.id,
      qty,
      estPrice: latest.price,
      checked,
      paidPrice: checked ? round2(latest.price * (0.97 + rng() * 0.06)) : null,
      store: checked ? 'Shoprite' : null,
      sample: true,
    };
  });

  return {
    version: 1,
    isSample: true,
    settings: {
      currency: 'MT',
      budget: 7500,
      theme: 'light',
      defaultStore: 'Shoprite',
      stores: [...DEFAULT_STORES],
    },
    products,
    list,
    history,
  };
}
