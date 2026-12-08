import React, { useState, useEffect } from 'react';
import { X, ArrowDownLeft, ArrowUpRight, SlidersHorizontal } from 'lucide-react';
import type { Product, TransactionType } from '../types/inventory';
import type { StockMovementInput } from '../hooks/useInventory';

interface StockMovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  initialType: TransactionType;
  defaultStaffName: string;
  onSubmit: (input: StockMovementInput) => Promise<Product>;
}

export function StockMovementModal({
  isOpen,
  onClose,
  product,
  initialType,
  defaultStaffName,
  onSubmit,
}: StockMovementModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [quantity, setQuantity] = useState<number>(1);
  const [referenceNo, setReferenceNo] = useState('');
  const [staffName, setStaffName] = useState(defaultStaffName);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !product) return;
    setType(initialType);
    setQuantity(initialType === 'ADJUST' ? product.quantity : 1);
    setReferenceNo('');
    setStaffName(defaultStaffName);
    setNote('');
    setError(null);
  }, [isOpen, product, initialType, defaultStaffName]);

  if (!isOpen || !product) return null;

  const previewAfter =
    type === 'IN'
      ? product.quantity + Math.max(0, Math.floor(quantity || 0))
      : type === 'OUT'
        ? product.quantity - Math.max(0, Math.floor(quantity || 0))
        : Math.max(0, Math.floor(quantity || 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        productId: product.id,
        type,
        quantity,
        referenceNo,
        staffName,
        note,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกการเคลื่อนไหวสต็อกไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">บันทึกรับเข้า / เบิกจ่ายสินค้า</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-sm font-semibold text-slate-900">{product.name}</p>
            <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
              {product.sku} · คงเหลือปัจจุบัน {product.quantity.toLocaleString('th-TH')} {product.unit}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setType('IN');
                setQuantity(1);
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                type === 'IN' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" /> รับเข้า
            </button>
            <button
              type="button"
              onClick={() => {
                setType('OUT');
                setQuantity(1);
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                type === 'OUT' ? 'bg-white text-red-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" /> เบิกจ่าย
            </button>
            <button
              type="button"
              onClick={() => {
                setType('ADJUST');
                setQuantity(product.quantity);
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                type === 'ADJUST' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> ปรับยอด
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {type === 'ADJUST' ? `ยอดคงเหลือใหม่ (${product.unit})` : `จำนวนที่${type === 'IN' ? 'รับเข้า' : 'เบิกออก'} (${product.unit})`}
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

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">ยอดหลังทำรายการ</label>
              <div
                className={`flex h-[38px] items-center rounded-lg border px-3 font-mono text-sm font-semibold tabular-nums ${
                  previewAfter < 0
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-slate-200 bg-slate-50 text-slate-900'
                }`}
              >
                {previewAfter.toLocaleString('th-TH')} {product.unit}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">เลขที่เอกสารอ้างอิง</label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder={type === 'IN' ? 'เช่น PO-2026-001' : 'เช่น REQ-2026-014'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">ผู้ทำรายการ</label>
              <input
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">หมายเหตุ</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting || previewAfter < 0}
              className={`rounded-lg px-4 py-2 text-xs font-medium text-white disabled:opacity-50 ${
                type === 'OUT'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-blue-700 hover:bg-blue-800'
              }`}
            >
              {submitting ? 'กำลังบันทึก...' : 'ยืนยันทำรายการ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
