import { useRef, useState } from 'react';
import { Database, Download, FileSpreadsheet, Moon, Plus, RotateCcw, Sun, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Modal } from './ui';
import { CURRENCIES, downloadFile, parseNumber, todayISO } from '../utils/formatters';

function Section({ title, children }) {
  return (
    <section className="mb-5 last:mb-0">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export default function SettingsModal({ open, onClose }) {
  const {
    settings, updateSettings, exportJSON, importBackup, exportCSV, resetToSample, clearSampleData, wipeAll, state, storageMode, toast,
  } = useStore();
  const fileRef = useRef(null);
  const [newStore, setNewStore] = useState('');
  const [budgetText, setBudgetText] = useState(null);

  const addStore = () => {
    const name = newStore.trim();
    if (!name) return;
    if (settings.stores.some((s) => s.toLowerCase() === name.toLowerCase())) {
      toast('Esse supermercado já existe', 'info');
      return;
    }
    updateSettings({ stores: [...settings.stores, name] });
    setNewStore('');
  };

  const removeStore = (name) => {
    if (settings.stores.length <= 1) {
      toast('Mantenha ao menos um supermercado', 'warning');
      return;
    }
    updateSettings({ stores: settings.stores.filter((s) => s !== name) });
  };

  const onFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (window.confirm('Importar este backup vai substituir todos os dados atuais. Continuar?')) {
        if (importBackup(String(reader.result))) onClose();
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const stamp = todayISO();
  const btn = 'btn-outline justify-start';

  return (
    <Modal open={open} onClose={onClose} title="Configurações" footer={<button className="btn-primary" onClick={onClose}>Concluído</button>}>
      <Section title="Moeda e orçamento">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Moeda</label>
            <select className="input" value={settings.currency} onChange={(e) => updateSettings({ currency: e.target.value })}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Orçamento mensal</label>
            <input
              className="input"
              inputMode="decimal"
              value={budgetText ?? String(settings.budget)}
              onChange={(e) => {
                setBudgetText(e.target.value);
                updateSettings({ budget: Math.max(0, parseNumber(e.target.value)) });
              }}
              onBlur={() => setBudgetText(null)}
            />
          </div>
        </div>
      </Section>

      <Section title="Aparência">
        <div className="grid grid-cols-2 gap-2">
          <button className={`${btn} ${settings.theme === 'light' ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/20' : ''}`} onClick={() => updateSettings({ theme: 'light' })}>
            <Sun size={16} /> Modo claro
          </button>
          <button className={`${btn} ${settings.theme === 'dark' ? 'border-brand-600 bg-brand-900/20' : ''}`} onClick={() => updateSettings({ theme: 'dark' })}>
            <Moon size={16} /> Modo escuro
          </button>
        </div>
      </Section>

      <Section title="Supermercados">
        <div className="mb-2 flex flex-wrap gap-2">
          {settings.stores.map((s) => (
            <span key={s} className="badge bg-stone-100 py-1 text-sm dark:bg-stone-800">
              {s}
              <button onClick={() => removeStore(s)} aria-label={`Remover ${s}`} className="text-stone-400 hover:text-red-600">
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input className="input" placeholder="Novo supermercado" value={newStore} onChange={(e) => setNewStore(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addStore()} />
          <button className="btn-secondary" onClick={addStore} aria-label="Adicionar supermercado">
            <Plus size={16} />
          </button>
        </div>
      </Section>

      <Section title="Exportar e importar">
        <div className="grid gap-2 sm:grid-cols-2">
          <button className={btn} onClick={() => downloadFile(`smartpantry-backup-${stamp}.json`, exportJSON(), 'application/json')}>
            <Download size={16} /> Backup completo (JSON)
          </button>
          <button className={btn} onClick={() => downloadFile(`smartpantry-gastos-${stamp}.csv`, exportCSV(), 'text/csv;charset=utf-8')}>
            <FileSpreadsheet size={16} /> Relatório de gastos (CSV/Excel)
          </button>
          <button className={btn} onClick={() => fileRef.current && fileRef.current.click()}>
            <Upload size={16} /> Importar backup (JSON)
          </button>
          <button className={btn} onClick={() => { onClose(); setTimeout(() => window.print(), 250); }}>
            <Download size={16} /> Imprimir / salvar lista em PDF
          </button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
        <p className="mt-2 flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
          <Database size={13} /> Dados salvos neste dispositivo ({storageMode === 'localstorage' ? 'LocalStorage' : 'IndexedDB'}). Funciona sem internet.
        </p>
      </Section>

      <Section title="Dados de exemplo">
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            className={btn}
            disabled={!state.isSample && !state.products.some((p) => p.sample)}
            onClick={() => {
              if (window.confirm('Remover os dados de exemplo (produtos, histórico e itens da lista)? Seus próprios dados são mantidos.')) clearSampleData();
            }}
          >
            <Trash2 size={16} /> Limpar dados de exemplo
          </button>
          <button
            className={btn}
            onClick={() => {
              if (window.confirm('Restaurar o padrão substitui todos os dados atuais pelos dados de exemplo. Continuar?')) resetToSample();
            }}
          >
            <RotateCcw size={16} /> Restaurar padrão
          </button>
        </div>
        <button
          className="mt-2 text-xs text-red-600 underline"
          onClick={() => {
            if (window.confirm('Apagar TODOS os dados (inclusive os seus)? Faça um backup antes. Esta ação não pode ser desfeita.')) wipeAll();
          }}
        >
          Apagar todos os dados
        </button>
      </Section>
    </Modal>
  );
}
