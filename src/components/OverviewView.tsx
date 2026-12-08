import { ArrowDownLeft, ArrowUpRight, AlertTriangle, PackagePlus, ScanBarcode } from 'lucide-react';
import { getStockStatus, type Product, type StockTransaction } from '../types/inventory';

interface OverviewViewProps {
  products: Product[];
  transactions: StockTransaction[];
  loading: boolean;
  seeding: boolean;
  onQuickStock: (product: Product, type: 'IN' | 'OUT') => void;
  onNavigate: (tab: 'products' | 'movements' | 'scanner') => void;
  onSeedSample: () => Promise<void>;
}

export function OverviewView({
  products,
  transactions,
  loading,
  seeding,
  onQuickStock,
  onNavigate,
  onSeedSample,
}: OverviewViewProps) {
  const totalSkus = products.length;
  const totalUnits = products.reduce((sum, p) => sum + p.quantity, 0);
  const totalValue = products.reduce((sum, p) => sum + p.quantity * Number(p.unit_price || 0), 0);
  const lowOrOutProducts = products.filter((p) => getStockStatus(p) !== 'in_stock');

  return (
    <div className="space-y-6">
      {/* 4-Column Flat KPI Grid */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">รายการสินค้าทั้งหมด (SKU)</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : totalSkus.toLocaleString('th-TH')}
          </p>
          <p className="mt-1 text-xs text-slate-500">รายการที่บันทึกในระบบ</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">จำนวนสินค้าคงเหลือรวม</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : totalUnits.toLocaleString('th-TH')}
          </p>
          <p className="mt-1 text-xs text-slate-500">หน่วยรวมทุกคลังจัดเก็บ</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">มูลค่าสินค้าคงคลังรวม</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : `฿${totalValue.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </p>
          <p className="mt-1 text-xs text-slate-500">คำนวณจากราคาต่อหน่วยล่าสุด</p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">แจ้งเตือนสต็อกต่ำ / หมด</p>
          <p className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${lowOrOutProducts.length > 0 ? 'text-amber-600' : 'text-emerald-700'}`}>
            {loading ? '—' : lowOrOutProducts.length.toLocaleString('th-TH')}
          </p>
          <p className="mt-1 text-xs text-slate-500">รายการที่ต่ำกว่าจุดสั่งซื้อขั้นต่ำ</p>
        </div>
      </div>

      {/* Empty Warehouse Prompt */}
      {!loading && products.length === 0 && (
        <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">ยังไม่มีรายการสินค้าในคลัง</h3>
            <p className="mt-1 text-xs text-slate-500">
              สามารถโหลดข้อมูลสินค้าตัวอย่าง 5 รายการเพื่อทดสอบการสแกน Barcode/QR และการอัปเดตสต็อกแบบ Real-time ได้ทันที
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedSample}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
            >
              <PackagePlus className="h-4 w-4" />
              {seeding ? 'กำลังโหลดสินค้าตัวอย่าง...' : 'โหลดข้อมูลสินค้าตัวอย่าง'}
            </button>
          </div>
        </div>
      )}

      {/* Split Workspace: Recent Movements (Left) + Low Stock Alert (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Transactions */}
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">ความเคลื่อนไหวสต็อกล่าสุด</h2>
              <p className="text-xs text-slate-500">อัปเดตอัตโนมัติแบบ Real-time เมื่อมีการรับเข้าหรือเบิกจ่าย</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('movements')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              ดูประวัติทั้งหมด
            </button>
          </div>

          <div className="overflow-x-auto">
            {transactions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                ยังไม่มีประวัติการรับเข้า-เบิกจ่ายสินค้า
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">เวลา</th>
                    <th className="px-4 py-2.5 font-medium">สินค้า</th>
                    <th className="px-4 py-2.5 font-medium">ประเภท</th>
                    <th className="px-4 py-2.5 text-right font-medium">จำนวน</th>
                    <th className="px-4 py-2.5 text-right font-medium">คงเหลือ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.slice(0, 8).map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-mono text-slate-500 whitespace-nowrap">
                        {new Date(tx.created_at).toLocaleTimeString('th-TH', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-slate-900 line-clamp-1">
                          {tx.products?.name || 'สินค้าที่ถูกลบ'}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {tx.products?.sku || '-'} · {tx.staff_name}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {tx.transaction_type === 'IN' ? (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <ArrowDownLeft className="h-3.5 w-3.5" /> รับเข้า
                          </span>
                        ) : tx.transaction_type === 'OUT' ? (
                          <span className="inline-flex items-center gap-1 font-medium text-red-700">
                            <ArrowUpRight className="h-3.5 w-3.5" /> เบิกจ่าย
                          </span>
                        ) : (
                          <span className="font-medium text-slate-700">ปรับยอด</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium tabular-nums whitespace-nowrap">
                        <span className={tx.quantity_change >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                          {tx.quantity_change > 0 ? `+${tx.quantity_change}` : tx.quantity_change}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {tx.quantity_after.toLocaleString('th-TH')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Low Stock & Quick Actions */}
        <section className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">รายการสินค้าต้องเติมสต็อก</h2>
              <p className="text-xs text-slate-500">สินค้าที่คงเหลือน้อยกว่าหรือเท่ากับ Min Stock</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              <ScanBarcode className="h-3.5 w-3.5" />
              สแกนรับเข้า
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {lowOrOutProducts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                สินค้าทุกรายการมีสต็อกอยู่ในเกณฑ์ปกติ
              </div>
            ) : (
              lowOrOutProducts.slice(0, 6).map((item) => {
                const status = getStockStatus(item);
                return (
                  <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle
                          className={`h-3.5 w-3.5 shrink-0 ${
                            status === 'out_of_stock' ? 'text-red-600' : 'text-amber-600'
                          }`}
                        />
                        <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                        {item.sku} · คงเหลือ {item.quantity}/{item.min_stock} {item.unit} · {item.location_code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickStock(item, 'IN')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      + รับเข้า
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
