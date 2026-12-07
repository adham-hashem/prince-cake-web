import React, { useEffect, useState } from 'react';
import { Banknote, Copy, ExternalLink, ImagePlus, Smartphone, Truck, X } from 'lucide-react';

// Payment codes shared with the backend: 0 = cash on delivery, 1 = e-wallet, 2 = InstaPay.
export type PaymentCode = 0 | 1 | 2;

export const PAYMENT_INFO = {
  instapayLink: 'https://ipn.eg/S/princecake/instapay/4vexKQ',
  instapayHandle: 'princecake@instapay',
  walletNumber: '01200253137',
  accountName: 'احمد محمد',
};

const OPTIONS: { code: PaymentCode; label: string; hint: string; Icon: typeof Truck }[] = [
  { code: 0, label: 'الدفع عند الاستلام', hint: 'ادفع نقداً عند استلام الطلب', Icon: Truck },
  { code: 2, label: 'إنستاباي', hint: 'حوّل المبلغ ثم ارفع صورة التحويل', Icon: Banknote },
  { code: 1, label: 'محفظة إلكترونية', hint: 'فودافون كاش وغيرها، ثم ارفع صورة التحويل', Icon: Smartphone },
];

interface Props {
  value: PaymentCode;
  onChange: (code: PaymentCode) => void;
  screenshot: File | null;
  onScreenshotChange: (file: File | null) => void;
  amount?: number;
  disabled?: boolean;
  error?: string;
}

const CopyButton: React.FC<{ text: string }> = ({ text }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        }).catch(() => undefined);
      }}
      className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-bold text-purple-700 shadow-sm hover:bg-purple-100"
    >
      <Copy size={12} /> {copied ? 'تم النسخ' : 'نسخ'}
    </button>
  );
};

const PaymentSelector: React.FC<Props> = ({ value, onChange, screenshot, onScreenshotChange, amount, disabled, error }) => {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!screenshot) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(screenshot);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshot]);

  const pickFile = (file: File | null) => {
    if (!file) return onScreenshotChange(null);
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) {
      alert('الصورة لازم تكون JPG أو PNG أو WebP');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      alert('حجم الصورة لازم يكون أقل من 4 ميجا');
      return;
    }
    onScreenshotChange(file);
  };

  return (
    <div className="space-y-3" dir="rtl">
      <div className="space-y-2">
        {OPTIONS.map(({ code, label, hint, Icon }) => (
          <label
            key={code}
            className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 p-3 transition-colors sm:p-4 ${value === code ? 'border-purple-500 bg-purple-50' : 'border-purple-200 hover:bg-purple-50'}`}
          >
            <input
              type="radio"
              name="paymentMethod"
              checked={value === code}
              onChange={() => onChange(code)}
              disabled={disabled}
              className="h-4 w-4 sm:h-5 sm:w-5"
            />
            <Icon className="h-5 w-5 text-purple-700" aria-hidden="true" />
            <span className="flex-1">
              <span className="block text-sm font-bold text-gray-800 sm:text-base">{label}</span>
              <span className="block text-xs text-gray-500">{hint}</span>
            </span>
          </label>
        ))}
      </div>

      {value !== 0 && (
        <div className="space-y-3 rounded-xl border-2 border-amber-200 bg-amber-50 p-3 sm:p-4">
          <p className="text-sm font-bold text-purple-900">
            خطوات الدفع{typeof amount === 'number' && amount > 0 ? ` (المبلغ المطلوب: ${amount.toFixed(2)} جنيه)` : ''}
          </p>

          {value === 2 ? (
            <div className="space-y-2 text-sm text-gray-800">
              <p>1. حوّل المبلغ على إنستاباي:</p>
              <div className="flex flex-wrap items-center gap-2">
                <bdi className="font-bold" dir="ltr">{PAYMENT_INFO.instapayHandle}</bdi>
                <CopyButton text={PAYMENT_INFO.instapayHandle} />
              </div>
              <a
                href={PAYMENT_INFO.instapayLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-2 text-xs font-bold text-white hover:bg-purple-700"
              >
                <ExternalLink size={14} /> افتح رابط الدفع
              </a>
            </div>
          ) : (
            <div className="space-y-2 text-sm text-gray-800">
              <p>1. حوّل المبلغ على رقم المحفظة:</p>
              <div className="flex flex-wrap items-center gap-2">
                <bdi className="text-base font-bold" dir="ltr">{PAYMENT_INFO.walletNumber}</bdi>
                <CopyButton text={PAYMENT_INFO.walletNumber} />
              </div>
            </div>
          )}
          <p className="text-sm text-gray-800">اسم الحساب: <span className="font-bold">{PAYMENT_INFO.accountName}</span></p>
          <p className="text-sm text-gray-800">2. خُد سكرين شوت لتأكيد التحويل وارفعه هنا:</p>

          {preview ? (
            <div className="relative inline-block">
              <img src={preview} alt="إيصال الدفع" className="max-h-56 rounded-lg border border-amber-300" />
              <button
                type="button"
                onClick={() => onScreenshotChange(null)}
                disabled={disabled}
                className="absolute -left-2 -top-2 rounded-full bg-red-600 p-1 text-white shadow"
                aria-label="حذف الصورة"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed border-amber-400 bg-white p-4 text-center text-sm font-medium text-purple-800 hover:bg-purple-50">
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
              ارفع صورة التحويل
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                disabled={disabled}
                onChange={(e) => pickFile(e.target.files?.[0] || null)}
              />
            </label>
          )}
          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
};

export default PaymentSelector;
