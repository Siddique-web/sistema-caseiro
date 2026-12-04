import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Modal } from './ui';
import { suggestItems } from '../utils/smartParser';
import { formatQty } from '../utils/formatters';

export default function SuggestModal({ open, onClose }) {
  const { products, list, productsById, applySuggestions, productStats, money } = useStore();
  const [picked, setPicked] = useState({});

  const suggestions = open ? suggestItems(products, list) : [];

  useEffect(() => {
    if (open) {
      const init = {};
      suggestItems(products, list).forEach((s) => {
        init[s.productId] = { on: true, qty: s.qty };
      });
      setPicked(init);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const chosen = suggestions.filter((s) => picked[s.productId]?.on);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Sugestão inteligente de compras"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn-primary"
            disabled={!chosen.length}
            onClick={() => {
              applySuggestions(chosen.map((s) => ({ productId: s.productId, qty: picked[s.productId].qty })));
              onClose();
            }}
          >
            <Sparkles size={16} /> Adicionar {chosen.length} à lista
          </button>
        </>
      }
    >
      <p className="mb-3 text-sm text-stone-600 dark:text-stone-300">
        Com base na data da última compra e na frequência média de cada produto, estes itens provavelmente acabaram em casa.
      </p>
      {suggestions.length === 0 ? (
        <p className="rounded-xl bg-stone-100 p-4 text-sm dark:bg-stone-800">
          Nada para repor agora. Os produtos do catálogo ainda estão dentro do prazo de consumo previsto.
        </p>
      ) : (
        <ul className="space-y-2">
          {suggestions.map((s) => {
            const p = productsById.get(s.productId);
            const latest = productStats.get(s.productId)?.latest;
            const state = picked[s.productId] || { on: false, qty: s.qty };
            return (
              <li key={s.productId} className="flex items-center gap-3 rounded-xl border border-stone-200 p-3 dark:border-stone-700">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-brand-600"
                  checked={!!state.on}
                  onChange={(e) => setPicked({ ...picked, [s.productId]: { ...state, on: e.target.checked } })}
                  aria-label={`Selecionar ${p.name}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <span className="truncate">{p.name}</span>
                    <span className={`badge ${s.urgency === 'alta' ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}`}>
                      {s.urgency === 'alta' ? 'Urgente' : 'Em breve'}
                    </span>
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    {s.reason}
                    {latest ? ` · último preço ${money(latest.price)}` : ''}
                  </div>
                </div>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  className="input w-20 text-center"
                  value={state.qty}
                  onChange={(e) => setPicked({ ...picked, [s.productId]: { ...state, qty: Math.max(0.5, Number(e.target.value) || 1) } })}
                  aria-label={`Quantidade de ${p.name} (${formatQty(state.qty)} ${p.unit})`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
