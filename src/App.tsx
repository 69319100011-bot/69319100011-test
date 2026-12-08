import { useState } from 'react';
import {
  LayoutDashboard,
  Boxes,
  ArrowLeftRight,
  ScanBarcode,
  Database,
  LogIn,
  LogOut,
  Plus,
  Menu,
  X,
  Wifi,
  WifiOff,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { dbClient } from './lib/supabaseClient';
import { useInventory, type ProductInput } from './hooks/useInventory';
import type { Product, TransactionType } from './types/inventory';
import { OverviewView } from './components/OverviewView';
import { ProductsView } from './components/ProductsView';
import { MovementsView } from './components/MovementsView';
import { ScannerView } from './components/ScannerView';
import { ProductFormModal } from './components/ProductFormModal';
import { StockMovementModal } from './components/StockMovementModal';
import { QrLabelModal } from './components/QrLabelModal';
import { CategoryModal } from './components/CategoryModal';
import { SqlSetupModal } from './components/SqlSetupModal';
import { AuthModal } from './components/AuthModal';

type NavTab = 'overview' | 'products' | 'movements' | 'scanner';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'ภาพรวมคลังสินค้า', icon: LayoutDashboard },
  { id: 'products', label: 'รายการสินค้า', icon: Boxes },
  { id: 'movements', label: 'รับเข้า / เบิกจ่าย', icon: ArrowLeftRight },
  { id: 'scanner', label: 'สแกน Barcode / QR', icon: ScanBarcode },
];

export default function App() {
  const {
    user,
    categories,
    products,
    transactions,
    loading,
    schemaMissing,
    errorMessage,
    realtimeState,
    lastRealtimeUpdate,
    fetchAllData,
    addProduct,
    updateProduct,
    deleteProduct,
    addCategory,
    deleteCategory,
    recordStockMovement,
    uploadProductImage,
    findProductByCode,
    seedSampleData,
  } = useInventory();

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [movementModal, setMovementModal] = useState<{
    open: boolean;
    product: Product | null;
    type: TransactionType;
  }>({ open: false, product: null, type: 'IN' });
  const [qrProduct, setQrProduct] = useState<Product | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [sqlModalOpen, setSqlModalOpen] = useState(false);
  const [authModal, setAuthModal] = useState<{ open: boolean; reason: string | null }>({
    open: false,
    reason: null,
  });

  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || '';
  const defaultStaffName = user?.email || 'พนักงานคลังสินค้า';

  const handleSaveProduct = async (input: ProductInput, editingId?: string) => {
    if (editingId) {
      await updateProduct(editingId, input);
    } else {
      await addProduct(input);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    await deleteProduct(product.id);
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    setSeedNotice(null);
    try {
      const addedCount = await seedSampleData();
      setSeedNotice({
        kind: 'success',
        text:
          addedCount > 0
            ? `โหลดข้อมูลสินค้าตัวอย่างสำเร็จ (${addedCount} รายการ)`
            : 'ข้อมูลสินค้าตัวอย่างมีอยู่ในคลังครบแล้ว',
      });
    } catch (err) {
      setSeedNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถโหลดสินค้าตัวอย่างได้',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = async () => {
    await dbClient.auth.signOut();
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (256px) */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-slate-200 px-6">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            kong stock
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Utilities: SQL Setup + Staff Auth */}
        <div className="space-y-2 border-t border-slate-200 p-4">
          <button
            type="button"
            onClick={() => setSqlModalOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            <Database className="h-4 w-4 shrink-0 text-slate-600" />
            <span>สคริปต์ SQL (Supabase)</span>
          </button>

          {user ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-900">{user.email}</p>
                <p className="text-[11px] text-emerald-700">Authenticated</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title="ออกจากระบบ"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModal({ open: true, reason: null })}
              className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <LogIn className="h-4 w-4 shrink-0 text-slate-600" />
              <span>เข้าสู่ระบบพนักงาน</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-50 flex w-64 flex-col bg-white">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
              <span className="text-base font-bold text-slate-900">kong stock</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded p-1.5 text-slate-500"
                aria-label="ปิดเมนู"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="space-y-2 border-t border-slate-200 p-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSqlModalOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
              >
                <Database className="h-4 w-4" />
                <span>สคริปต์ SQL (Supabase)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (user) handleSignOut();
                  else setAuthModal({ open: true, reason: null });
                }}
                className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
              >
                {user ? <LogOut className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
                <span>{user ? 'ออกจากระบบ' : 'เข้าสู่ระบบพนักงาน'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar (Contextual Breadcrumb + Real-time State + Primary Action) */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="เปิดเมนู"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-slate-400 sm:inline">คลังสินค้า</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <h1 className="truncate font-semibold text-slate-900">{activeNavLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Real WebSocket Realtime Channel Telemetry */}
            <div
              className="hidden items-center gap-1.5 text-xs sm:flex"
              title={lastRealtimeUpdate || 'สถานะการเชื่อมต่อ Supabase Realtime'}
            >
              {realtimeState === 'connected' ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-slate-600 whitespace-nowrap">Realtime เชื่อมต่อแล้ว</span>
                </>
              ) : realtimeState === 'connecting' ? (
                <span className="text-slate-500 whitespace-nowrap">กำลังเชื่อมต่อ Realtime...</span>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-600" />
                  <span className="text-amber-700 whitespace-nowrap">ไม่ได้เชื่อมต่อ Realtime</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('scanner')}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex whitespace-nowrap shrink-0"
            >
              <ScanBarcode className="h-4 w-4" />
              สแกนด่วน
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              เพิ่มสินค้าใหม่
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {/* Schema Setup Alert Banner (Only shown if SQL hasn't been executed in Supabase yet) */}
          {(schemaMissing || errorMessage) && (
            <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    {schemaMissing ? 'ยังไม่ได้ติดตั้งตารางฐานข้อมูลใน Supabase' : 'พบข้อผิดพลาดในการเชื่อมต่อ'}
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    {errorMessage || 'กรุณารันสคริปต์ SQL ใน Supabase SQL Editor เพื่อสร้างตาราง, RLS และ Storage Bucket'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSqlModalOpen(true)}
                  className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  เปิดสคริปต์ SQL
                </button>
                <button
                  type="button"
                  onClick={() => fetchAllData()}
                  className="rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                >
                  ลองเชื่อมต่อใหม่
                </button>
              </div>
            </div>
          )}

          {seedNotice && (
            <div
              className={`mb-6 flex items-center justify-between gap-3 rounded-xl border p-4 text-xs ${
                seedNotice.kind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              <div className="flex items-center gap-2">
                {seedNotice.kind === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
                )}
                <span>{seedNotice.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setSeedNotice(null)}
                className="rounded p-1 hover:bg-black/5"
                aria-label="ปิดการแจ้งเตือน"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              products={products}
              transactions={transactions}
              loading={loading}
              seeding={seeding}
              onQuickStock={(product, type) => setMovementModal({ open: true, product, type })}
              onNavigate={(tab) => setActiveTab(tab)}
              onSeedSample={handleSeedSample}
            />
          )}

          {activeTab === 'products' && (
            <ProductsView
              products={products}
              categories={categories}
              loading={loading}
              seeding={seeding}
              onAddProduct={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              onEditProduct={(product) => {
                setEditingProduct(product);
                setProductModalOpen(true);
              }}
              onDeleteProduct={handleDeleteProduct}
              onQuickStock={(product, type) => setMovementModal({ open: true, product, type })}
              onShowQr={(product) => setQrProduct(product)}
              onOpenCategories={() => setCategoryModalOpen(true)}
              onSeedSample={handleSeedSample}
            />
          )}

          {activeTab === 'movements' && (
            <MovementsView
              products={products}
              transactions={transactions}
              defaultStaffName={defaultStaffName}
              onRecordMovement={recordStockMovement}
            />
          )}

          {activeTab === 'scanner' && (
            <ScannerView
              products={products}
              defaultStaffName={defaultStaffName}
              onFindByCode={findProductByCode}
              onRecordMovement={recordStockMovement}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <ProductFormModal
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        editingProduct={editingProduct}
        categories={categories}
        user={user}
        onSave={handleSaveProduct}
        onUploadImage={uploadProductImage}
        onRequestAuth={(reason) => setAuthModal({ open: true, reason })}
      />

      <StockMovementModal
        isOpen={movementModal.open}
        onClose={() => setMovementModal((prev) => ({ ...prev, open: false }))}
        product={movementModal.product}
        initialType={movementModal.type}
        defaultStaffName={defaultStaffName}
        onSubmit={recordStockMovement}
      />

      <QrLabelModal product={qrProduct} onClose={() => setQrProduct(null)} />

      <CategoryModal
        isOpen={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        categories={categories}
        onAdd={addCategory}
        onDelete={deleteCategory}
      />

      <SqlSetupModal
        isOpen={sqlModalOpen}
        onClose={() => setSqlModalOpen(false)}
        onRetryConnection={() => fetchAllData()}
        schemaMissing={schemaMissing}
      />

      <AuthModal
        isOpen={authModal.open}
        onClose={() => setAuthModal({ open: false, reason: null })}
        reasonMessage={authModal.reason}
      />
    </div>
  );
}
