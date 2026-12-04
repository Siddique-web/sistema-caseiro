import { useState } from 'react';
import Navbar from './components/Navbar';
import Dashboard from './components/Dashboard';
import ActiveList, { PrintView } from './components/ActiveList';
import Catalog from './components/Catalog';
import Pantry from './components/Pantry';
import ProductModal from './components/ProductModal';
import SettingsModal from './components/SettingsModal';
import SmartImportModal from './components/SmartImportModal';
import SuggestModal from './components/SuggestModal';
import { Toaster } from './components/ui';

export default function App() {
  const [tab, setTab] = useState('dashboard');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [productModal, setProductModal] = useState({ open: false, id: null });

  const openProduct = (id) => setProductModal({ open: true, id });
  const newProduct = () => setProductModal({ open: true, id: null });

  return (
    <>
      <div className="min-h-screen print:hidden">
        <Navbar tab={tab} setTab={setTab} onOpenSettings={() => setSettingsOpen(true)} />
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 md:ml-64 md:max-w-none md:px-8 md:pb-10 md:pt-8">
          <div className="mx-auto max-w-5xl">
            {tab === 'dashboard' && (
              <Dashboard onOpenSettings={() => setSettingsOpen(true)} onGoList={() => setTab('list')} onOpenProduct={openProduct} />
            )}
            {tab === 'list' && <ActiveList onOpenImport={() => setImportOpen(true)} onOpenSuggest={() => setSuggestOpen(true)} onNewProduct={newProduct} />}
            {tab === 'catalog' && <Catalog onNewProduct={newProduct} onEditProduct={openProduct} />}
            {tab === 'pantry' && <Pantry />}
          </div>
        </main>
      </div>

      <PrintView />
      <Toaster />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <SmartImportModal open={importOpen} onClose={() => setImportOpen(false)} />
      <SuggestModal open={suggestOpen} onClose={() => setSuggestOpen(false)} />
      <ProductModal open={productModal.open} productId={productModal.id} onClose={() => setProductModal({ open: false, id: null })} />
    </>
  );
}
