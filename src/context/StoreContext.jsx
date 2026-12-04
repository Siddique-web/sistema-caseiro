import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { loadState, saveState } from '../utils/storage';
import { buildSeedData } from '../data/seedData';
import {
  DEFAULT_STORES,
  formatMoney,
  todayISO,
  toCSV,
  uid,
} from '../utils/formatters';
import {
  budgetLevel,
  categorySeries,
  computeInflation,
  computeTotals,
  getPriceStats,
  monthlySeries,
} from '../utils/finance';

const StoreContext = createContext(null);

function normalizeState(raw) {
  const seed = { currency: 'MT', budget: 7500, theme: 'light', defaultStore: DEFAULT_STORES[0], stores: [...DEFAULT_STORES] };
  const settings = { ...seed, ...(raw.settings || {}) };
  if (!Array.isArray(settings.stores) || !settings.stores.length) settings.stores = [...DEFAULT_STORES];
  if (!settings.stores.includes(settings.defaultStore)) settings.defaultStore = settings.stores[0];
  return {
    version: 1,
    isSample: !!raw.isSample,
    settings,
    products: Array.isArray(raw.products) ? raw.products.map((p) => ({ prices: [], pantry: null, lastPurchase: null, ...p })) : [],
    list: Array.isArray(raw.list) ? raw.list : [],
    history: Array.isArray(raw.history) ? raw.history : [],
  };
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [storageMode, setStorageMode] = useState('');
  const stateRef = useRef(null);
  const readyRef = useRef(false);

  // Carrega do IndexedDB; se estiver vazio, instala os dados de exemplo.
  useEffect(() => {
    let alive = true;
    loadState().then((saved) => {
      if (!alive) return;
      const initial = saved && saved.products ? normalizeState(saved) : buildSeedData();
      stateRef.current = initial;
      readyRef.current = true;
      setState(initial);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Persistencia com debounce
  useEffect(() => {
    if (!state || !readyRef.current) return undefined;
    const t = setTimeout(() => {
      saveState(state).then(setStorageMode);
    }, 250);
    return () => clearTimeout(t);
  }, [state]);

  // Tema claro/escuro
  useEffect(() => {
    if (!state) return;
    const dark = state.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('sp-theme', dark ? 'dark' : 'light');
    } catch (e) {
      /* ignora */
    }
  }, [state?.settings.theme]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = useCallback((fn) => {
    const next = fn(stateRef.current);
    stateRef.current = next;
    setState(next);
    return next;
  }, []);

  const toast = useCallback((message, type = 'success') => {
    const id = uid();
    setToasts((t) => [...t.slice(-3), { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);

  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const currency = state?.settings.currency || 'MT';
  const money = useCallback((v) => formatMoney(v, currency), [currency]);

  // ---------- Produtos ----------
  const addProduct = useCallback(
    (data) => {
      const id = uid();
      const { initialPrice, initialStore, ...rest } = data;
      const prices = [];
      if (initialPrice > 0) {
        prices.push({ id: uid(), date: todayISO(), price: Number(initialPrice), store: initialStore || stateRef.current.settings.defaultStore });
      }
      const product = {
        brand: '',
        minStock: 1,
        freqDays: 14,
        lastPurchase: null,
        pantry: null,
        ...rest,
        id,
        name: rest.name.trim(),
        prices,
      };
      commit((s) => ({ ...s, products: [...s.products, product] }));
      toast(`"${product.name}" adicionado ao catálogo`);
      return id;
    },
    [commit, toast]
  );

  const updateProduct = useCallback(
    (id, patch) => {
      commit((s) => ({ ...s, products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
    },
    [commit]
  );

  const deleteProduct = useCallback(
    (id) => {
      commit((s) => ({
        ...s,
        products: s.products.filter((p) => p.id !== id),
        list: s.list.filter((i) => i.productId !== id),
      }));
      toast('Produto removido', 'info');
    },
    [commit, toast]
  );

  const addPriceEntry = useCallback(
    (productId, entry) => {
      commit((s) => {
        const stores = s.settings.stores.includes(entry.store) ? s.settings.stores : [...s.settings.stores, entry.store];
        return {
          ...s,
          settings: { ...s.settings, stores },
          products: s.products.map((p) =>
            p.id === productId ? { ...p, prices: [...p.prices, { id: uid(), date: entry.date, price: Number(entry.price), store: entry.store }] } : p
          ),
        };
      });
      toast('Preço registrado no histórico');
    },
    [commit, toast]
  );

  const removePriceEntry = useCallback(
    (productId, entryId) => {
      commit((s) => ({
        ...s,
        products: s.products.map((p) => (p.id === productId ? { ...p, prices: p.prices.filter((e) => e.id !== entryId) } : p)),
      }));
    },
    [commit]
  );

  // ---------- Lista ativa ----------
  const addToList = useCallback(
    (productId, opts = {}) => {
      const s = stateRef.current;
      if (s.list.some((i) => i.productId === productId)) {
        toast('Esse item já está na lista', 'info');
        return false;
      }
      const p = s.products.find((x) => x.id === productId);
      if (!p) return false;
      const latest = getPriceStats(p).latest;
      const item = {
        id: uid(),
        productId,
        qty: opts.qty ?? 1,
        estPrice: opts.price ?? (latest ? latest.price : 0),
        checked: false,
        paidPrice: null,
        store: null,
      };
      commit((st) => ({ ...st, list: [...st.list, item] }));
      toast(`${p.name} adicionado à lista${latest ? ` (${formatMoney(item.estPrice, s.settings.currency)})` : ''}`);
      return true;
    },
    [commit, toast]
  );

  const updateListItem = useCallback(
    (id, patch) => {
      commit((s) => ({ ...s, list: s.list.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
    },
    [commit]
  );

  const removeListItem = useCallback(
    (id) => {
      commit((s) => ({ ...s, list: s.list.filter((i) => i.id !== id) }));
    },
    [commit]
  );

  const clearList = useCallback(() => {
    commit((s) => ({ ...s, list: [] }));
    toast('Lista limpa', 'info');
  }, [commit, toast]);

  const checkItem = useCallback(
    (id, { price, store }) => {
      const before = computeTotals(stateRef.current);
      const next = commit((s) => ({
        ...s,
        settings: { ...s.settings, defaultStore: store || s.settings.defaultStore },
        list: s.list.map((i) => (i.id === id ? { ...i, checked: true, paidPrice: Number(price), store } : i)),
      }));
      const item = next.list.find((i) => i.id === id);
      const p = next.products.find((x) => x.id === item.productId);
      const after = computeTotals(next);
      const diff = (item.paidPrice - item.estPrice) * item.qty;
      if (diff < -0.005) toast(`${p.name}: ${formatMoney(-diff, next.settings.currency)} abaixo do estimado 🎉`);
      else if (diff > 0.005) toast(`${p.name}: ${formatMoney(diff, next.settings.currency)} acima do estimado`, 'warning');
      else toast(`${p.name} no carrinho`);
      if (after.percent > 95 && before.percent <= 95) {
        setTimeout(() => toast('Atenção: o orçamento do mês está quase esgotado!', 'warning'), 600);
      } else if (after.percent >= 75 && before.percent < 75) {
        setTimeout(() => toast('Você passou de 75% do orçamento do mês', 'warning'), 600);
      }
    },
    [commit, toast]
  );

  const uncheckItem = useCallback(
    (id) => {
      commit((s) => ({ ...s, list: s.list.map((i) => (i.id === id ? { ...i, checked: false, paidPrice: null, store: null } : i)) }));
    },
    [commit]
  );

  const finalizePurchase = useCallback(() => {
    const s = stateRef.current;
    const checked = s.list.filter((i) => i.checked);
    if (!checked.length) {
      toast('Nenhum item no carrinho para finalizar', 'warning');
      return null;
    }
    const date = todayISO();
    const items = checked.map((i) => {
      const p = s.products.find((x) => x.id === i.productId);
      return {
        productId: i.productId,
        name: p ? p.name : 'Produto removido',
        category: p ? p.category : 'Mercearia',
        unit: p ? p.unit : 'un',
        qty: i.qty,
        price: i.paidPrice ?? i.estPrice,
        store: i.store || s.settings.defaultStore,
      };
    });
    const total = items.reduce((sum, it) => sum + it.qty * it.price, 0);
    const estimated = checked.reduce((sum, i) => sum + i.qty * i.estPrice, 0);
    const stores = [...new Set(items.map((it) => it.store))];
    const products = s.products.map((p) => {
      const its = items.filter((it) => it.productId === p.id);
      if (!its.length) return p;
      const last = its[its.length - 1];
      return {
        ...p,
        lastPurchase: date,
        pantry: { level: 'full', setAt: date },
        prices: [...p.prices, { id: uid(), date, price: last.price, store: last.store }],
      };
    });
    const record = { id: uid(), date, total, estimated, stores, items };
    commit(() => ({
      ...s,
      products,
      history: [...s.history, record],
      list: s.list.filter((i) => !i.checked),
    }));
    const saved = estimated - total;
    if (saved > 0.005) toast(`Compra finalizada! Você economizou ${formatMoney(saved, s.settings.currency)} 🎉`);
    else toast('Compra finalizada e preços salvos no histórico');
    return record;
  }, [commit, toast]);

  // ---------- Despensa ----------
  const setPantryLevel = useCallback(
    (productId, level) => {
      const s = stateRef.current;
      const p = s.products.find((x) => x.id === productId);
      if (!p) return;
      commit((st) => ({
        ...st,
        products: st.products.map((x) => (x.id === productId ? { ...x, pantry: { level, setAt: todayISO() } } : x)),
      }));
      if (level === 'out') {
        const added = addToList(productId);
        if (added) toast(`${p.name} acabou — enviado para a lista`, 'info');
      }
    },
    [commit, toast, addToList]
  );

  // ---------- Sugestoes e importacao ----------
  const applySuggestions = useCallback(
    (picks) => {
      const s = stateRef.current;
      const newItems = [];
      picks.forEach(({ productId, qty }) => {
        if (s.list.some((i) => i.productId === productId)) return;
        const p = s.products.find((x) => x.id === productId);
        if (!p) return;
        const latest = getPriceStats(p).latest;
        newItems.push({ id: uid(), productId, qty, estPrice: latest ? latest.price : 0, checked: false, paidPrice: null, store: null });
      });
      commit((st) => ({ ...st, list: [...st.list, ...newItems] }));
      toast(`${newItems.length} item(ns) sugerido(s) adicionado(s) à lista`);
    },
    [commit, toast]
  );

  const importItems = useCallback(
    ({ items, mode, store, date }) => {
      const s = stateRef.current;
      const map = new Map(s.products.map((p) => [p.id, { ...p, prices: [...p.prices] }]));
      let list = [...s.list];
      const historyItems = [];
      let created = 0;
      let linked = 0;
      items
        .filter((it) => it.included && it.name.trim())
        .forEach((it) => {
          let p;
          if (it.matchId && map.has(it.matchId)) {
            p = map.get(it.matchId);
            linked += 1;
          } else {
            p = {
              id: uid(),
              name: it.name.trim(),
              category: it.category,
              unit: it.unit,
              brand: '',
              minStock: 1,
              freqDays: 14,
              lastPurchase: null,
              pantry: null,
              prices: [],
            };
            map.set(p.id, p);
            created += 1;
          }
          if (mode === 'receipt') {
            if (it.price > 0) p.prices.push({ id: uid(), date, price: Number(it.price), store });
            if (!p.lastPurchase || p.lastPurchase <= date) {
              p.lastPurchase = date;
              p.pantry = { level: 'full', setAt: date };
            }
            historyItems.push({ productId: p.id, name: p.name, category: p.category, unit: p.unit, qty: it.qty, price: Number(it.price) || 0, store });
          } else {
            const existing = list.find((l) => l.productId === p.id);
            if (existing) {
              list = list.map((l) => (l.id === existing.id ? { ...l, qty: l.qty + it.qty, estPrice: it.price > 0 ? Number(it.price) : l.estPrice } : l));
            } else {
              list.push({ id: uid(), productId: p.id, qty: it.qty, estPrice: Number(it.price) || 0, checked: false, paidPrice: null, store: null });
            }
          }
        });
      const history = [...s.history];
      if (mode === 'receipt' && historyItems.length) {
        const total = historyItems.reduce((sum, it) => sum + it.qty * it.price, 0);
        history.push({ id: uid(), date, total, estimated: total, stores: [store], items: historyItems, source: 'recibo' });
      }
      const stores = s.settings.stores.includes(store) || !store ? s.settings.stores : [...s.settings.stores, store];
      commit(() => ({ ...s, settings: { ...s.settings, stores }, products: Array.from(map.values()), list, history }));
      toast(
        mode === 'receipt'
          ? `Recibo importado: ${linked} vinculado(s), ${created} novo(s)`
          : `Lista importada: ${linked} vinculado(s), ${created} novo(s) produto(s)`
      );
      return { created, linked };
    },
    [commit, toast]
  );

  // ---------- Configuracoes e dados ----------
  const updateSettings = useCallback(
    (patch) => {
      commit((s) => {
        const settings = { ...s.settings, ...patch };
        if (!settings.stores.includes(settings.defaultStore)) settings.defaultStore = settings.stores[0];
        return { ...s, settings };
      });
    },
    [commit]
  );

  const resetToSample = useCallback(() => {
    commit((s) => {
      const seed = buildSeedData();
      return { ...seed, settings: { ...seed.settings, currency: s.settings.currency, theme: s.settings.theme } };
    });
    toast('Dados de exemplo restaurados');
  }, [commit, toast]);

  const clearSampleData = useCallback(() => {
    commit((s) => {
      const products = s.products.filter((p) => !p.sample);
      const ids = new Set(products.map((p) => p.id));
      return {
        ...s,
        isSample: false,
        products,
        list: s.list.filter((i) => !i.sample && ids.has(i.productId)),
        history: s.history.filter((h) => !h.sample),
      };
    });
    toast('Dados de exemplo removidos', 'info');
  }, [commit, toast]);

  const wipeAll = useCallback(() => {
    commit((s) => ({ ...s, isSample: false, products: [], list: [], history: [] }));
    toast('Todos os dados foram apagados', 'info');
  }, [commit, toast]);

  const exportJSON = useCallback(() => JSON.stringify({ app: 'smartpantry', exportedAt: new Date().toISOString(), ...stateRef.current }, null, 2), []);

  const importBackup = useCallback(
    (text) => {
      try {
        const obj = JSON.parse(text);
        if (!obj || !Array.isArray(obj.products) || !Array.isArray(obj.list) || !Array.isArray(obj.history)) {
          throw new Error('Formato inválido');
        }
        commit(() => normalizeState(obj));
        toast('Backup importado com sucesso');
        return true;
      } catch (e) {
        toast('Arquivo de backup inválido', 'error');
        return false;
      }
    },
    [commit, toast]
  );

  const exportCSV = useCallback(() => {
    const s = stateRef.current;
    const rows = [['Data', 'Supermercado', 'Produto', 'Categoria', 'Quantidade', 'Unidade', `Preço unitário (${s.settings.currency})`, `Total (${s.settings.currency})`, 'Origem']];
    const sortedHistory = [...s.history].sort((a, b) => (a.date < b.date ? -1 : 1));
    sortedHistory.forEach((h) =>
      h.items.forEach((it) =>
        rows.push([h.date, it.store, it.name, it.category, it.qty, it.unit, it.price.toFixed(2), (it.qty * it.price).toFixed(2), h.source === 'recibo' ? 'Recibo' : 'Compra finalizada'])
      )
    );
    const byId = Object.fromEntries(s.products.map((p) => [p.id, p]));
    s.list
      .filter((i) => i.checked)
      .forEach((i) => {
        const p = byId[i.productId];
        if (!p) return;
        const price = i.paidPrice ?? i.estPrice;
        rows.push([todayISO(), i.store || '', p.name, p.category, i.qty, p.unit, price.toFixed(2), (i.qty * price).toFixed(2), 'Carrinho atual']);
      });
    return '\ufeff' + toCSV(rows);
  }, []);

  // ---------- Derivados ----------
  const derived = useMemo(() => {
    if (!state) return null;
    const productStats = new Map(state.products.map((p) => [p.id, getPriceStats(p)]));
    const totals = computeTotals(state);
    return {
      productStats,
      totals,
      level: budgetLevel(totals.percent),
      monthly: monthlySeries(state, 6),
      categoryData: categorySeries(state, 6),
      inflation: computeInflation(state.products),
      productsById: new Map(state.products.map((p) => [p.id, p])),
    };
  }, [state]);

  const value = useMemo(() => {
    if (!state) return null;
    return {
      state,
      settings: state.settings,
      products: state.products,
      list: state.list,
      history: state.history,
      ...derived,
      money,
      storageMode,
      toasts,
      toast,
      dismissToast,
      addProduct,
      updateProduct,
      deleteProduct,
      addPriceEntry,
      removePriceEntry,
      addToList,
      updateListItem,
      removeListItem,
      clearList,
      checkItem,
      uncheckItem,
      finalizePurchase,
      setPantryLevel,
      applySuggestions,
      importItems,
      updateSettings,
      resetToSample,
      clearSampleData,
      wipeAll,
      exportJSON,
      importBackup,
      exportCSV,
    };
  }, [
    state, derived, money, storageMode, toasts, toast, dismissToast, addProduct, updateProduct, deleteProduct, addPriceEntry,
    removePriceEntry, addToList, updateListItem, removeListItem, clearList, checkItem, uncheckItem, finalizePurchase,
    setPantryLevel, applySuggestions, importItems, updateSettings, resetToSample, clearSampleData, wipeAll, exportJSON,
    importBackup, exportCSV,
  ]);

  if (!value) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-stone-500">Carregando SmartPantry…</div>
    );
  }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider');
  return ctx;
}
