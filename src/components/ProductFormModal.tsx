import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, Sparkles, Lock, Image as ImageIcon } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { Category, Product } from '../types/inventory';
import type { ProductInput } from '../hooks/useInventory';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingProduct: Product | null;
  categories: Category[];
  user: User | null;
  onSave: (input: ProductInput, editingId?: string) => Promise<void>;
  onUploadImage: (file: File) => Promise<string>;
  onRequestAuth: (reason: string) => void;
}

export function ProductFormModal({
  isOpen,
  onClose,
  editingProduct,
  categories,
  user,
  onSave,
  onUploadImage,
  onRequestAuth,
}: ProductFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [unit, setUnit] = useState('ชิ้น');
  const [quantity, setQuantity] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(10);
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [locationCode, setLocationCode] = useState('A-01-01');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingProduct) {
      setSku(editingProduct.sku);
      setBarcode(editingProduct.barcode);
      setName(editingProduct.name);
      setDescription(editingProduct.description || '');
      setCategoryId(editingProduct.category_id || '');
      setUnit(editingProduct.unit);
      setQuantity(editingProduct.quantity);
      setMinStock(editingProduct.min_stock);
      setUnitPrice(Number(editingProduct.unit_price));
      setLocationCode(editingProduct.location_code);
      setImageUrl(editingProduct.image_url || '');
    } else {
      const randNum = Math.floor(1000 + Math.random() * 9000);
      setSku(`SKU-${randNum}`);
      setBarcode(`8850${Date.now().toString().slice(-9)}`);
      setName('');
      setDescription('');
      setCategoryId(categories[0]?.id || '');
      setUnit('ชิ้น');
      setQuantity(0);
      setMinStock(10);
      setUnitPrice(0);
      setLocationCode('A-01-01');
      setImageUrl('');
    }
  }, [isOpen, editingProduct, categories]);

  if (!isOpen) return null;

  const generateCodes = () => {
    const prefix = 'PRD';
    const rand = Math.floor(10000 + Math.random() * 89999);
    setSku(`${prefix}-${rand}`);
    setBarcode(`8850${Date.now().toString().slice(-9)}`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!user) {
      onRequestAuth('กรุณาเข้าสู่ระบบพนักงานก่อนอัปโหลดรูปภาพเข้า Supabase Storage');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const url = await onUploadImage(file);
      setImageUrl(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ';
      if (msg === 'AUTH_REQUIRED_FOR_UPLOAD') {
        onRequestAuth('กรุณาเข้าสู่ระบบพนักงานก่อนอัปโหลดรูปภาพเข้า Supabase Storage');
      } else {
        setError(msg);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSave(
        {
          sku,
          barcode,
          name,
          description,
          category_id: categoryId || null,
          unit,
          quantity,
          min_stock: minStock,
          unit_price: unitPrice,
          location_code: locationCode,
          image_url: imageUrl || null,
        },
        editingProduct?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกข้อมูลสินค้าไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            {editingProduct ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่เข้าคลัง'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Image Upload Section */}
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={name || 'รูปสินค้า'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ImageIcon className="h-8 w-8 text-slate-300" />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    if (!user) {
                      onRequestAuth('กรุณาเข้าสู่ระบบพนักงานเพื่ออัปโหลดไฟล์เข้า Supabase Storage (Authenticated Policy)');
                      return;
                    }
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {user ? <Upload className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5 text-amber-600" />}
                  {uploading ? 'กำลังอัปโหลด...' : user ? 'อัปโหลดรูปภาพ (Storage)' : 'เข้าสู่ระบบเพื่ออัปโหลดรูป'}
                </button>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-xs text-red-600 hover:underline"
                  >
                    ลบรูปภาพ
                  </button>
                )}
              </div>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="หรือวาง URL รูปภาพสินค้าโดยตรง (https://...)"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">รหัส SKU *</label>
                {!editingProduct && (
                  <button
                    type="button"
                    onClick={generateCodes}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    สุ่มรหัสอัตโนมัติ
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">รหัส Barcode / QR *</label>
              <input
                type="text"
                required
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">ชื่อสินค้า *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น เครื่องสแกนบาร์โค้ดไร้สาย 2D"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">หมวดหมู่</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="">ไม่ระบุหมวดหมู่</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">ตำแหน่งจัดเก็บ (Location)</label>
              <input
                type="text"
                required
                value={locationCode}
                onChange={(e) => setLocationCode(e.target.value)}
                placeholder="A-01-01"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">หน่วยนับ *</label>
              <input
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="ชิ้น / กล่อง / แพ็ค"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                จำนวนคงเหลือ {editingProduct ? '(แก้ยอดโดยตรง)' : 'เริ่มต้น'}
              </label>
              <input
                type="number"
                min={0}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">จุดสั่งซื้อขั้นต่ำ (Min Stock)</label>
              <input
                type="number"
                min={0}
                required
                value={minStock}
                onChange={(e) => setMinStock(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">ราคาต่อหน่วย (บาท)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">รายละเอียดเพิ่มเติม</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="สเปกสินค้า หมายเหตุการจัดเก็บ หรือซัพพลายเออร์"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? 'กำลังบันทึก...' : editingProduct ? 'บันทึกการแก้ไข' : 'เพิ่มสินค้า'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
