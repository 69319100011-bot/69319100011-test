import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  ScanBarcode,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  Package,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { getStockStatus, type Product, type TransactionType } from '../types/inventory';
import type { StockMovementInput } from '../hooks/useInventory';

interface ScannerViewProps {
  products: Product[];
  defaultStaffName: string;
  onFindByCode: (code: string) => Promise<Product | null>;
  onRecordMovement: (input: StockMovementInput) => Promise<Product>;
}

const READER_ELEMENT_ID = 'kongstock-barcode-reader';

export function ScannerView({
  products,
  defaultStaffName,
  onFindByCode,
  onRecordMovement,
}: ScannerViewProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const manualInputRef = useRef<HTMLInputElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanInput, setScanInput] = useState('');
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [matchedProduct, setMatchedProduct] = useState<Product | null>(null);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const [actionType, setActionType] = useState<TransactionType>('IN');
  const [amount, setAmount] = useState<number>(1);
  const [referenceNo, setReferenceNo] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Sync matchedProduct with live Realtime products array
  useEffect(() => {
    if (!matchedProduct) return;
    const latest = products.find((p) => p.id === matchedProduct.id);
    if (latest) {
      setMatchedProduct(latest);
    }
  }, [products, matchedProduct]);

  const handleLookupCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      setSearching(true);
      setLastScannedCode(code);
      setNotFoundCode(null);
      setActionMsg(null);

      try {
        const found = await onFindByCode(code);
        if (found) {
          setMatchedProduct(found);
        } else {
          setMatchedProduct(null);
          setNotFoundCode(code);
        }
      } finally {
        setSearching(false);
      }
    },
    [onFindByCode]
  );

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        const state = scannerRef.current.getState();
        if (state === 2 || state === 3) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    await stopCamera();

    try {
      const html5Qr = new Html5Qrcode(READER_ELEMENT_ID);
      scannerRef.current = html5Qr;

      await html5Qr.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 180 },
        },
        (decodedText) => {
          setScanInput(decodedText);
          handleLookupCode(decodedText);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      setCameraActive(true);
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `ไม่สามารถเปิดกล้องได้: ${err.message} (สามารถใช้เครื่องสแกน USB หรือพิมพ์รหัส Barcode ด้านล่างแทนได้)`
          : 'ไม่สามารถเข้าถึงกล้องได้ กรุณาตรวจสอบสิทธิ์การใช้งานกล้องในเบราว์เซอร์'
      );
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleLookupCode(scanInput);
  };

  const handleConfirmStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedProduct) return;
    setSubmitting(true);
    setActionMsg(null);
    try {
      const updated = await onRecordMovement({
        productId: matchedProduct.id,
        type: actionType,
        quantity: amount,
        referenceNo,
        staffName: defaultStaffName,
        note: note || `สแกนผ่าน Barcode (${matchedProduct.barcode})`,
      });
      setMatchedProduct(updated);
      setActionMsg({
        kind: 'success',
        text: `อัปเดตสต็อก ${updated.name} เป็น ${updated.quantity.toLocaleString('th-TH')} ${updated.unit} แล้ว`,
      });
      setReferenceNo('');
      setNote('');
    } catch (err) {
      setActionMsg({
        kind: 'error',
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกสต็อก',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Camera + USB Barcode Input */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">สแกน Barcode / QR Code</h2>
            <p className="text-xs text-slate-500">รองรับกล้องมือถือ เว็บแคม และเครื่องยิง Barcode USB</p>
          </div>

          {cameraActive ? (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap"
            >
              <CameraOff className="h-4 w-4" />
              ปิดกล้อง
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Camera className="h-4 w-4" />
              เปิดกล้องสแกน
            </button>
          )}
        </div>

        {/* Camera Viewport */}
        <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
          <div id={READER_ELEMENT_ID} className="min-h-[260px] w-full" />
          {!cameraActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-300">
              <ScanBarcode className="mb-3 h-10 w-10 text-slate-500" />
              <p className="text-sm font-medium text-white">กล้องสแกนปิดอยู่</p>
              <p className="mt-1 max-w-xs text-xs text-slate-400">
                กดปุ่ม &quot;เปิดกล้องสแกน&quot; ด้านบน หรือยิงเครื่องอ่าน Barcode ลงในช่องค้นหาด้านล่าง
              </p>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{cameraError}</span>
          </div>
        )}

        {/* Hardware USB Scanner / Manual Input */}
        <form onSubmit={handleManualSubmit} className="space-y-2 pt-1">
          <label className="block text-xs font-medium text-slate-700">
            ค้นหาด้วยรหัส Barcode / SKU (รองรับเครื่องยิงบาร์โค้ด USB กด Enter อัตโนมัติ)
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={manualInputRef}
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="ยิง Barcode หรือพิมพ์รหัส SKU..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !scanInput.trim()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              {searching ? 'กำลังค้นหา...' : 'ค้นหา'}
            </button>
          </div>
        </form>

        {/* Quick Test Barcodes from live inventory */}
        {products.length > 0 && (
          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-xs text-slate-500">คลิกเพื่อทดสอบสแกนรหัสสินค้าที่มีในระบบ:</p>
            <div className="flex flex-wrap gap-1.5">
              {products.slice(0, 4).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setScanInput(p.barcode);
                    handleLookupCode(p.barcode);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  {p.barcode} · {p.sku}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Right Column: Matched Product & Instant Stock Adjustment */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
        <div className="mb-4 border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">ผลการค้นหาและปรับสต็อกด่วน</h2>
          <p className="text-xs text-slate-500">
            {lastScannedCode
              ? `รหัสที่สแกนล่าสุด: ${lastScannedCode}`
              : 'สแกนหรือกรอกรหัส Barcode เพื่อแสดงข้อมูลสินค้า'}
          </p>
        </div>

        {notFoundCode ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50 p-8 text-center">
            <AlertCircle className="mb-2 h-8 w-8 text-red-600" />
            <p className="text-sm font-semibold text-red-900">ไม่พบสินค้าที่ตรงกับรหัสนี้</p>
            <p className="mt-1 font-mono text-xs text-red-700">{notFoundCode}</p>
            <p className="mt-2 text-xs text-red-600">
              ตรวจสอบรหัส Barcode/SKU อีกครั้ง หรือเพิ่มสินค้าใหม่ในเมนูรายการสินค้า
            </p>
          </div>
        ) : !matchedProduct ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Package className="mb-3 h-10 w-10 text-slate-300" />
            <p className="text-sm font-medium text-slate-700">รอรับสัญญาณการสแกนสินค้า</p>
            <p className="mt-1 max-w-xs text-xs text-slate-500">
              เมื่อพบสินค้าตรงกัน ระบบจะแสดงจำนวนคงเหลือล่าสุดแบบ Real-time พร้อมปุ่มรับเข้า-เบิกจ่ายทันที
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Matched Product Header */}
            <div className="flex items-start gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                {matchedProduct.image_url ? (
                  <img
                    src={matchedProduct.image_url}
                    alt={matchedProduct.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package className="h-6 w-6 text-slate-400" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-slate-900">{matchedProduct.name}</h3>
                <p className="mt-1 font-mono text-xs text-slate-500">
                  SKU: {matchedProduct.sku} · Barcode: {matchedProduct.barcode} · ชั้นวาง {matchedProduct.location_code}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    คงเหลือล่าสุด: {matchedProduct.quantity.toLocaleString('th-TH')} {matchedProduct.unit}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    ขั้นต่ำ: {matchedProduct.min_stock} {matchedProduct.unit}
                  </span>
                  <span
                    className={`font-medium ${
                      getStockStatus(matchedProduct) === 'in_stock'
                        ? 'text-emerald-700'
                        : getStockStatus(matchedProduct) === 'low_stock'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {getStockStatus(matchedProduct) === 'in_stock'
                      ? 'สถานะ: ปกติ'
                      : getStockStatus(matchedProduct) === 'low_stock'
                        ? 'สถานะ: ใกล้หมด'
                        : 'สถานะ: หมดสต็อก'}
                  </span>
                </div>
              </div>
            </div>

            {/* Instant IN / OUT Form */}
            <form onSubmit={handleConfirmStock} className="space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setActionType('IN')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-colors ${
                    actionType === 'IN' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowDownLeft className="h-4 w-4" /> รับเข้าสินค้า (+)
                </button>
                <button
                  type="button"
                  onClick={() => setActionType('OUT')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-medium transition-colors ${
                    actionType === 'OUT' ? 'bg-white text-red-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowUpRight className="h-4 w-4" /> เบิกจ่ายสินค้า (-)
                </button>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700">
                    จำนวนที่{actionType === 'IN' ? 'รับเข้า' : 'เบิกจ่าย'} ({matchedProduct.unit})
                  </label>
                  <div className="flex items-center gap-1">
                    {[1, 5, 10, 20].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmount(preset)}
                        className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                          amount === preset
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min={1}
                  required
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-base font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="เลขที่เอกสารอ้างอิง (ถ้ามี)"
                  className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="หมายเหตุ (ถ้ามี)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {actionMsg && (
                <div
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                    actionMsg.kind === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {actionMsg.kind === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <span>{actionMsg.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full rounded-lg py-2.5 text-sm font-medium text-white disabled:opacity-50 ${
                  actionType === 'OUT' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-700 hover:bg-blue-800'
                }`}
              >
                {submitting
                  ? 'กำลังบันทึก...'
                  : `ยืนยัน${actionType === 'IN' ? 'รับเข้า' : 'เบิกจ่าย'} ${amount} ${matchedProduct.unit}`}
              </button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
