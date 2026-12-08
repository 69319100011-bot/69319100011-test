import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Download, Printer } from 'lucide-react';
import type { Product } from '../types/inventory';

interface QrLabelModalProps {
  product: Product | null;
  onClose: () => void;
}

export function QrLabelModal({ product, onClose }: QrLabelModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!product) return;
    QRCode.toDataURL(product.barcode, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [product]);

  if (!product) return null;

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `QR-${product.sku}-${product.barcode}.png`;
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">ฉลาก QR / Barcode สินค้า</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center p-6 text-center">
          <div className="w-full rounded-lg border border-slate-200 bg-white p-5">
            <p className="text-sm font-semibold text-slate-900">{product.name}</p>
            <p className="mt-1 font-mono text-xs text-slate-500">
              SKU: {product.sku} · Loc: {product.location_code}
            </p>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR Code สำหรับ ${product.barcode}`}
                className="mx-auto my-4 h-44 w-44 rounded border border-slate-100"
              />
            )}
            <div className="mx-auto flex h-10 max-w-[200px] items-stretch justify-center gap-[2px] border-t border-slate-100 pt-2">
              {product.barcode.split('').map((ch, idx) => {
                const w = (Number(ch) % 3) + 1;
                return (
                  <span
                    key={`${ch}-${idx}`}
                    className="inline-block bg-slate-900"
                    style={{ width: `${w * 1.5}px` }}
                  />
                );
              })}
            </div>
            <p className="mt-1.5 font-mono text-sm font-semibold tracking-widest text-slate-900">
              {product.barcode}
            </p>
          </div>

          <div className="no-print mt-5 flex w-full items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              ดาวน์โหลด QR
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              พิมพ์ฉลาก
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
