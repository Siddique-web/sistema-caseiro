// Parser inteligente de recibos/listas em lote e previsao de consumo.
import { daysBetween, normalizeText, todayISO } from './formatters';
import { getPriceStats } from './finance';

const CATEGORY_KEYWORDS = {
  'Hortifrúti': ['tomate', 'cebola', 'batata', 'alface', 'banana', 'maca', 'laranja', 'cenoura', 'fruta', 'legume', 'couve', 'alho', 'limao', 'repolho', 'abacate', 'manga', 'pepino', 'abobora', 'pimento', 'ananas'],
  'Açougue/Proteínas': ['frango', 'carne', 'peixe', 'ovo', 'ovos', 'bife', 'salsicha', 'fiambre', 'porco', 'atum', 'sardinha', 'camarao', 'linguica', 'costeleta', 'carapau', 'bacon'],
  'Laticínios': ['leite', 'queijo', 'iogurte', 'manteiga', 'requeijao', 'natas', 'margarina'],
  'Limpeza': ['detergente', 'sabao', 'lixivia', 'amaciador', 'desinfetante', 'esponja', 'cloro', 'omo', 'limpa', 'vassoura', 'saco do lixo'],
  'Higiene': ['shampoo', 'champo', 'sabonete', 'pasta de dentes', 'dentifrico', 'papel higienico', 'desodorizante', 'fralda', 'creme', 'escova', 'absorvente'],
  'Bebidas': ['agua', 'sumo', 'refrigerante', 'cerveja', 'vinho', 'cha', 'cafe', 'coca', 'fanta', 'sprite', 'refresco'],
  'Mercearia': ['arroz', 'feijao', 'massa', 'acucar', 'sal', 'oleo', 'farinha', 'bolacha', 'pao', 'molho', 'cereal', 'macarrao', 'esparguete', 'espaguete'],
};

export function guessCategory(name) {
  const norm = normalizeText(name);
  const tokens = norm.split(' ');
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const kw of kws) {
      if (kw.includes(' ')) {
        if (norm.includes(kw)) return cat;
      } else if (tokens.some((t) => t === kw || (kw.length >= 4 && t.startsWith(kw)))) {
        return cat;
      }
    }
  }
  return 'Mercearia';
}

function normalizePrice(str) {
  let s = str.trim();
  const hasDot = s.includes('.');
  const hasComma = s.includes(',');
  if (hasDot && hasComma) {
    const decimalSep = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    const thousandSep = decimalSep === '.' ? ',' : '.';
    s = s.split(thousandSep).join('').replace(decimalSep, '.');
  } else if (hasComma) {
    const parts = s.split(',');
    s = parts.length > 2 ? parts.join('') : s.replace(',', '.');
  } else if (hasDot) {
    const parts = s.split('.');
    if (parts.length > 2) s = parts.slice(0, -1).join('') + '.' + parts[parts.length - 1];
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

export function parseLine(rawLine) {
  let line = String(rawLine || '').trim();
  if (!line) return null;
  line = line.replace(/^[-*•]\s+/, '').replace(/^\d+[.)]\s+/, '');
  line = line.replace(/\b(MZN|MT|EUR|USD|BRL|meticais|metical)\b/gi, ' ').replace(/R\$|€|\$/g, ' ');
  line = line.replace(/\s+/g, ' ').trim();
  if (!line) return null;

  let price = null;
  let rest = line;
  const pm = line.match(/(\d+(?:[.,]\d+)*)\s*$/);
  if (pm && pm.index !== undefined) {
    const before = line.slice(0, pm.index);
    // So considera preco se o numero final nao colar numa palavra (ex.: "Omo3")
    if (before === '' || /[\s\-–—:@=]$/.test(before)) {
      price = normalizePrice(pm[1]);
      rest = before.replace(/[\s\-–—:@=]+$/, '').trim();
    }
  }
  if (!rest) return null;

  let qty = 1;
  let name = rest;
  let m = rest.match(/^(\d+(?:[.,]\d+)?)\s*[xX×]\s+(.+)$/);
  if (m) {
    qty = normalizePrice(m[1]) || 1;
    name = m[2];
  } else if ((m = rest.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*[xX×]$/))) {
    qty = normalizePrice(m[2]) || 1;
    name = m[1];
  } else if ((m = rest.match(/^(.+?)\s+[xX×]\s*(\d+(?:[.,]\d+)?)$/))) {
    qty = normalizePrice(m[2]) || 1;
    name = m[1];
  }
  name = capitalize(name.replace(/\s+/g, ' ').trim());
  if (!name) return null;
  return { raw: rawLine.trim(), name, qty, price };
}

function tokensOf(s) {
  return normalizeText(s).split(' ').filter(Boolean);
}

export function matchProduct(name, products) {
  const norm = normalizeText(name);
  if (!norm) return null;
  const exact = products.find((p) => normalizeText(p.name) === norm);
  if (exact) return exact;
  const tokensA = new Set(tokensOf(name));
  let best = null;
  let bestScore = 0;
  products.forEach((p) => {
    const pn = normalizeText(p.name);
    let score = 0;
    const shorter = pn.length < norm.length ? pn : norm;
    const longer = pn.length < norm.length ? norm : pn;
    if (shorter.length >= 4 && longer.includes(shorter)) score = 0.85;
    const tokensB = new Set(tokensOf(p.name));
    const inter = [...tokensA].filter((t) => tokensB.has(t)).length;
    const union = new Set([...tokensA, ...tokensB]).size;
    const jac = union ? inter / union : 0;
    score = Math.max(score, jac);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  });
  return bestScore >= 0.6 ? best : null;
}

export function parseReceiptText(text, products) {
  const lines = String(text || '').split(/\r?\n/);
  const out = [];
  lines.forEach((l, idx) => {
    const parsed = parseLine(l);
    if (!parsed) return;
    const match = matchProduct(parsed.name, products);
    const latest = match ? getPriceStats(match).latest : null;
    out.push({
      key: `${idx}-${parsed.name}`,
      raw: parsed.raw,
      name: match ? match.name : parsed.name,
      qty: parsed.qty,
      price: parsed.price !== null ? parsed.price : latest ? latest.price : 0,
      matchId: match ? match.id : null,
      category: match ? match.category : guessCategory(parsed.name),
      unit: match ? match.unit : 'un',
      included: true,
    });
  });
  return out;
}

// ---- Gestao de despensa / previsao ----

export function pantryStatus(product, today = todayISO()) {
  if (!product.lastPurchase) return { level: null, ratio: 0, daysSince: null, auto: true, remaining: 0 };
  const daysSince = Math.max(0, daysBetween(product.lastPurchase, today));
  const freq = product.freqDays > 0 ? product.freqDays : 14;
  const ratio = daysSince / freq;
  if (product.pantry && product.pantry.setAt >= product.lastPurchase) {
    const level = product.pantry.level;
    return { level, ratio, daysSince, auto: false, remaining: level === 'full' ? 100 : level === 'low' ? 30 : 0 };
  }
  const level = ratio < 0.5 ? 'full' : ratio < 1 ? 'low' : 'out';
  return { level, ratio, daysSince, auto: true, remaining: Math.max(0, Math.min(100, Math.round((1 - ratio) * 100))) };
}

export function suggestItems(products, list, today = todayISO()) {
  const onList = new Set(list.map((i) => i.productId));
  const out = [];
  products.forEach((p) => {
    if (onList.has(p.id) || !p.lastPurchase) return;
    const st = pantryStatus(p, today);
    if (st.level === null) return;
    let reason = null;
    if (!st.auto && st.level === 'out') reason = 'Marcado como "Acabou" na despensa';
    else if (!st.auto && st.level === 'low') reason = 'Marcado como "Acabando" na despensa';
    else if (st.ratio >= 0.85) {
      reason = `Comprado há ${st.daysSince} dias; costuma durar ~${p.freqDays} dias`;
    }
    if (!reason) return;
    out.push({
      productId: p.id,
      reason,
      urgency: st.ratio >= 1 || st.level === 'out' ? 'alta' : 'média',
      ratio: st.ratio,
      qty: Math.max(1, Number(p.minStock) || 1),
    });
  });
  return out.sort((a, b) => b.ratio - a.ratio);
}
