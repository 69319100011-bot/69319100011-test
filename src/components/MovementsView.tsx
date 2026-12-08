import React, { useState, useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  SlidersHorizontal,
  Search,
  Download,
  CheckCircle2,
} from 'lucide-react';
import type { Product, StockTransaction, TransactionType } from '../types/inventory';
import type { StockMovementInput } from '../hooks/useInventory';

interface MovementsViewProps {
  products: Product[];
  transactions: StockTransaction[];
  defaultStaffName: string;
  onRecordMovement: (input: StockMovementInput) => Promise<Product>;
}

export function MovementsView({
  products,
  transactions,
  defaultStaffName,
  onRecordMovement,
}: MovementsViewProps) {
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [type, setType] = useState<TransactionType>('IN');
  const [quantity, setQuantity] = useState<number>(1);
  const [referenceNo, setReferenceNo] = useState('');
  const [staffName, setStaffName] = useState(defaultStaffName);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [filterType, setFilterType] = useState<'ALL' | TransactionType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0] || null,
    [products, selectedProductId]
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterType !== 'ALL' && tx.transaction_type !== filterType) return false;
      if (!q) return true;
      return (
        (tx.products?.name || '').toLowerCase().includes(q) ||
        (tx.products?.sku || '').toLowerCase().includes(q) ||
        (tx.reference_no || '').toLowerCase().includes(q) ||
        tx.staff_name.toLowerCase().includes(q) ||
        (tx.note || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, filterType, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const updated = await onRecordMovement({
        productId: selectedProduct.id,
        type,
        quantity,
        referenceNo,
        staffName: staffName || defaultStaffName,
        note,
      });
      setFeedback({
        kind: 'success',
        text: `บันทึก${type === 'IN' ? 'รับเข้า' : type === 'OUT' ? 'เบิกจ่าย' : 'ปรับยอด'} ${updated.name} สำเร็จ (คงเหลือ ${updated.quantity} ${updated.unit})`,
      });
      setReferenceNo('');
      setNote('');
      setQuantity(type === 'ADJUST' ? updated.quantity : 1);
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถบันทึกรายการได้',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'SKU', 'Product', 'Type', 'Change', 'Before', 'After', 'Reference', 'Staff', 'Note'];
    const rows = filteredTransactions.map((tx) => [
      new Date(tx.created_at).toISOString(),
      tx.products?.sku || '',
      `"${(tx.products?.name || '').replace(/"/g, '""')}"`,
      tx.transaction_type,
      tx.quantity_change,
      tx.quantity_before,
      tx.quantity_after,
      `"${(tx.reference_no || '').replace(/"/g, '""')}"`,
      `"${tx.staff_name.replace(/"/g, '""')}"`,
      `"${(tx.note || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stock-movements-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Quick Entry Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">บันทึกรับเข้า / เบิกจ่ายสินค้า</h2>
            <p className="text-xs text-slate-500">เลือกสินค้าและระบุจำนวน ระบบจะอัปเดตยอดสต็อกและส่งสัญญาณ Real-time ทันที</p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setType('IN');
                setQuantity(1);
              }}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                type === 'IN' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" /> รับเข้า (IN)
            </button>
            <button
              type="button"
              onClick={() => {
                setType('OUT');
                setQuantity(1);
              }}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                type === 'OUT' ? 'bg-white text-red-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" /> เบิกจ่าย (OUT)
            </button>
            <button
              type="button"
              onClick={() => {
                setType('ADJUST');
                setQuantity(selectedProduct?.quantity ?? 0);
              }}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                type === 'ADJUST' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> ปรับยอด (ADJUST)
            </button>
          </div>
        </div>

        {products.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            กรุณาเพิ่มสินค้าอย่างน้อย 1 รายการก่อนบันทึกรับเข้า-เบิกจ่าย
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
            <div className="md:col-span-4">
              <label className="mb-1 block text-xs font-medium text-slate-700">เลือกสินค้า</label>
              <select
                value={selectedProduct?.id || ''}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.sku}] {p.name} (คงเหลือ {p.quantity} {p.unit})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {type === 'ADJUST' ? 'ยอดสุทธิใหม่' : 'จำนวน'}
              </label>
              <input
                type="number"
                min={type === 'ADJUST' ? 0 : 1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">เลขที่อ้างอิง</label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="PO / REQ"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">ผู้ทำรายการ</label>
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className={`w-full rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                  type === 'OUT' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-700 hover:bg-blue-800'
                }`}
              >
                {submitting ? 'กำลังบันทึก...' : 'บันทึกรายการ'}
              </button>
            </div>

            <div className="md:col-span-12">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="หมายเหตุเพิ่มเติม (เช่น เบิกไปใช้แผนกผลิต / รับเข้าจากซัพพลายเออร์)"
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </form>
        )}

        {feedback && (
          <div
            className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
              feedback.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {feedback.kind === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
            <span>{feedback.text}</span>
          </div>
        )}
      </section>

      {/* Transactions Ledger */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหา SKU, ชื่อสินค้า, เลขที่เอกสาร, พนักงาน..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {[
                { id: 'ALL', label: 'ทั้งหมด' },
                { id: 'IN', label: 'รับเข้า' },
                { id: 'OUT', label: 'เบิกจ่าย' },
                { id: 'ADJUST', label: 'ปรับยอด' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id as typeof filterType)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    filterType === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredTransactions.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            ดาวน์โหลด CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          {filteredTransactions.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              ไม่พบประวัติการทำรายการที่ตรงกับเงื่อนไข
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">วัน-เวลา</th>
                  <th className="px-4 py-3 font-medium">สินค้า / SKU</th>
                  <th className="px-4 py-3 font-medium">ประเภท</th>
                  <th className="px-4 py-3 text-right font-medium">เปลี่ยนแปลง</th>
                  <th className="px-4 py-3 text-right font-medium">ก่อน → หลัง</th>
                  <th className="px-4 py-3 font-medium">อ้างอิง · พนักงาน</th>
                  <th className="px-4 py-3 font-medium">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(tx.created_at).toLocaleString('th-TH', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{tx.products?.name || 'สินค้าที่ถูกลบ'}</p>
                      <p className="font-mono text-[11px] text-slate-500">{tx.products?.sku || '-'}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {tx.transaction_type === 'IN' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <ArrowDownLeft className="h-3.5 w-3.5" /> รับเข้า
                        </span>
                      ) : tx.transaction_type === 'OUT' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-red-700">
                          <ArrowUpRight className="h-3.5 w-3.5" /> เบิกจ่าย
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                          <SlidersHorizontal className="h-3.5 w-3.5" /> ปรับยอด
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      <span className={tx.quantity_change >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                        {tx.quantity_change > 0 ? `+${tx.quantity_change}` : tx.quantity_change}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {tx.quantity_before.toLocaleString('th-TH')} →{' '}
                      <span className="font-semibold text-slate-900">
                        {tx.quantity_after.toLocaleString('th-TH')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p className="font-mono text-[11px] text-slate-900">{tx.reference_no || '-'}</p>
                      <p className="text-[11px] text-slate-500">{tx.staff_name}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{tx.note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
