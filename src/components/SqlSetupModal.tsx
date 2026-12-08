import { useState } from 'react';
import { X, Copy, Check, Database, RefreshCw } from 'lucide-react';
import sqlSchemaText from '../../supabase_schema.sql?raw';

interface SqlSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRetryConnection: () => void;
  schemaMissing: boolean;
}

export function SqlSetupModal({
  isOpen,
  onClose,
  onRetryConnection,
  schemaMissing,
}: SqlSetupModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sqlSchemaText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = sqlSchemaText;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                สคริปต์ SQL สำหรับติดตั้งฐานข้อมูล Supabase (รันครั้งเดียวจบ)
              </h2>
              <p className="text-xs text-slate-500">
                สร้างตาราง categories, products, stock_transactions · เปิด RLS 4 Policies ทุกตาราง · สร้าง Storage Bucket และเปิด Realtime
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-200 bg-slate-50 px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ol className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <li>1. คัดลอกโค้ด SQL ด้านล่าง</li>
              <li>2. เปิด Supabase Dashboard → SQL Editor → New query</li>
              <li>3. วางโค้ดแล้วกด Run จากนั้นกด &quot;เชื่อมต่อใหม่อีกครั้ง&quot;</li>
            </ol>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                {copied ? 'คัดลอก SQL แล้ว' : 'คัดลอกสคริปต์ SQL'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onRetryConnection();
                  if (!schemaMissing) onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                เชื่อมต่อใหม่อีกครั้ง
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-950 p-5">
          <pre className="font-mono text-xs leading-relaxed text-slate-200">
            <code>{sqlSchemaText}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
