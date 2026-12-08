import { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  QrCode,
  Pencil,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  Tags,
  Package,
  PackagePlus,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { getStockStatus, type Category, type Product } from '../types/inventory';

interface ProductsViewProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  seeding: boolean;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => Promise<void>;
  onQuickStock: (product: Product, type: 'IN' | 'OUT') => void;
  onShowQr: (product: Product) => void;
  onOpenCategories: () => void;
  onSeedSample: () => Promise<void>;
}

export function ProductsView({
  products,
  categories,
  loading,
  seeding,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onQuickStock,
  onShowQr,
  onOpenCategories,
  onSeedSample,
}: ProductsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category_id !== categoryFilter) {
        return false;
      }
      const st = getStockStatus(p);
      if (statusFilter !== 'all' && st !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.location_code.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const handleDelete = async (p: Product) => {
    setDeletingId(p.id);
    try {
      await onDeleteProduct(p);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter & Actions Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า, SKU, Barcode หรือ Location..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">ทุกหมวดหมู่</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'in_stock', label: 'ปกติ' },
              { id: 'low_stock', label: 'ใกล้หมด' },
              { id: 'out_of_stock', label: 'หมดสต็อก' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={seeding}
            onClick={onSeedSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <PackagePlus className="h-3.5 w-3.5" />
            {seeding ? 'กำลังโหลด...' : 'โหลดสินค้าตัวอย่าง'}
          </button>
          <button
            type="button"
            onClick={onOpenCategories}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Tags className="h-3.5 w-3.5" />
            หมวดหมู่
          </button>
          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            เพิ่มสินค้าใหม่
          </button>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-4 px-5 py-4">
                <div className="h-10 w-10 animate-pulse rounded-lg bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <Package className="h-10 w-10 text-slate-300" />
            <div>
              <p className="text-sm font-medium text-slate-900">ไม่พบรายการสินค้า</p>
              <p className="mt-1 text-xs text-slate-500">
                {products.length === 0
                  ? 'ยังไม่มีสินค้าในฐานข้อมูล กดเพิ่มสินค้าใหม่หรือโหลดข้อมูลตัวอย่าง'
                  : 'ลองปรับคำค้นหาหรือตัวกรองหมวดหมู่/สถานะสินค้า'}
              </p>
            </div>
            {products.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={onSeedSample}
                className="mt-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {seeding ? 'กำลังโหลดข้อมูลสินค้าตัวอย่าง...' : 'โหลดข้อมูลสินค้าตัวอย่าง'}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">สินค้า / รหัสอ้างอิง</th>
                  <th className="px-4 py-3 font-medium">หมวดหมู่ · ตำแหน่ง</th>
                  <th className="px-4 py-3 text-right font-medium">คงเหลือ</th>
                  <th className="px-4 py-3 text-right font-medium">ราคา/หน่วย</th>
                  <th className="px-4 py-3 font-medium">สถานะ</th>
                  <th className="px-4 py-3 text-right font-medium">จัดการสต็อก</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => {
                  const status = getStockStatus(product);
                  return (
                    <tr key={product.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                            {product.image_url ? (
                              <img
                                src={product.image_url}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package className="h-4 w-4 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">{product.name}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {product.sku} · {product.barcode}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-slate-600">
                        <p className="text-slate-800">{product.categories?.name || 'ไม่ระบุหมวดหมู่'}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                          ชั้นวาง {product.location_code}
                        </p>
                      </td>

                      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-sm font-semibold text-slate-900">
                          {product.quantity.toLocaleString('th-TH')}
                        </span>{' '}
                        <span className="text-slate-500">{product.unit}</span>
                        <p className="text-[11px] text-slate-400">ขั้นต่ำ {product.min_stock}</p>
                      </td>

                      <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        ฿{Number(product.unit_price).toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {status === 'in_stock' && (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> ปกติ
                          </span>
                        )}
                        {status === 'low_stock' && (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5" /> ใกล้หมด
                          </span>
                        )}
                        {status === 'out_of_stock' && (
                          <span className="inline-flex items-center gap-1 font-medium text-red-700">
                            <XCircle className="h-3.5 w-3.5" /> หมดสต็อก
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onQuickStock(product, 'IN')}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                            title="รับเข้าสินค้า"
                          >
                            <ArrowDownLeft className="h-3.5 w-3.5" /> รับเข้า
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickStock(product, 'OUT')}
                            disabled={product.quantity <= 0}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
                            title="เบิกจ่ายสินค้า"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" /> เบิกจ่าย
                          </button>
                          <button
                            type="button"
                            onClick={() => onShowQr(product)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="ดู/พิมพ์ QR & Barcode"
                          >
                            <QrCode className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditProduct(product)}
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="แก้ไขสินค้า"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === product.id}
                            onClick={() => handleDelete(product)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                            title="ลบสินค้า"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
