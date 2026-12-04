import { Archive, LayoutDashboard, Moon, Settings, ShoppingBasket, ShoppingCart, Sun, Tags } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const TABS = [
  { id: 'dashboard', label: 'Painel', icon: LayoutDashboard },
  { id: 'list', label: 'Lista', icon: ShoppingCart },
  { id: 'catalog', label: 'Catálogo', icon: Tags },
  { id: 'pantry', label: 'Despensa', icon: Archive },
];

export default function Navbar({ tab, setTab, onOpenSettings }) {
  const { settings, updateSettings, list } = useStore();
  const dark = settings.theme === 'dark';
  const pending = list.filter((i) => !i.checked).length;
  const toggleTheme = () => updateSettings({ theme: dark ? 'light' : 'dark' });

  return (
    <>
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-stone-200 bg-white px-4 py-5 dark:border-stone-800 dark:bg-stone-900 md:flex print:hidden">
        <div className="mb-8 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <ShoppingBasket size={22} />
          </div>
          <div className="leading-tight">
            <div className="font-bold">SmartPantry</div>
            <div className="text-xs text-stone-500 dark:text-stone-400">&amp; Market</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                tab === id
                  ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-200'
                  : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
              }`}
            >
              <Icon size={18} />
              <span className="flex-1 text-left">{label}</span>
              {id === 'list' && pending > 0 && (
                <span className="rounded-full bg-brand-600 px-2 py-0.5 text-xs text-white">{pending}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="flex gap-2">
          <button className="btn-secondary flex-1" onClick={toggleTheme}>
            {dark ? <Sun size={16} /> : <Moon size={16} />} {dark ? 'Claro' : 'Escuro'}
          </button>
          <button className="btn-secondary" onClick={onOpenSettings} aria-label="Configurações">
            <Settings size={16} />
          </button>
        </div>
      </aside>

      {/* Cabecalho (mobile) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-stone-800 dark:bg-stone-900/90 md:hidden print:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            <ShoppingBasket size={18} />
          </div>
          <span className="font-bold">SmartPantry</span>
        </div>
        <div className="flex gap-1">
          <button className="btn-ghost" onClick={toggleTheme} aria-label="Alternar tema">
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button className="btn-ghost" onClick={onOpenSettings} aria-label="Configurações">
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Navegacao inferior (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-4 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-stone-800 dark:bg-stone-900 md:hidden print:hidden">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              tab === id ? 'text-brand-700 dark:text-brand-300' : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Icon size={22} />
            {label}
            {id === 'list' && pending > 0 && (
              <span className="absolute right-[26%] top-1.5 rounded-full bg-brand-600 px-1.5 text-[10px] leading-4 text-white">{pending}</span>
            )}
          </button>
        ))}
      </nav>
    </>
  );
}
