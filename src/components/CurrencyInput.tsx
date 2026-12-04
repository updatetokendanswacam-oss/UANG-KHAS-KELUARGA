import React from 'react';

interface CurrencyInputProps {
  value: string;
  onChange: (rawNumericString: string) => void;
  placeholder?: string;
  required?: boolean;
  allowNegative?: boolean;
  showQuickChips?: boolean;
  className?: string;
  ariaLabel?: string;
}

function formatWithDots(raw: string, allowNegative: boolean): string {
  if (!raw) return '';
  const isNeg = allowNegative && raw.startsWith('-');
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return isNeg ? '-' : '';
  const num = Number(digits);
  if (!Number.isFinite(num)) return '';
  return `${isNeg ? '-' : ''}${num.toLocaleString('id-ID')}`;
}

export const CurrencyInput: React.FC<CurrencyInputProps> = ({
  value,
  onChange,
  placeholder = '0',
  required = false,
  allowNegative = false,
  showQuickChips = false,
  className = '',
  ariaLabel,
}) => {
  const formatted = formatWithDots(value, allowNegative);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputVal = e.target.value;
    const isNeg = allowNegative && inputVal.startsWith('-');
    const digits = inputVal.replace(/[^0-9]/g, '');
    if (!digits) {
      onChange(isNeg ? '-' : '');
      return;
    }
    const clean = String(Number(digits));
    onChange(isNeg ? `-${clean}` : clean);
  };

  const addIncrement = (delta: number) => {
    const current = Number(value.replace(/[^0-9-]/g, '')) || 0;
    onChange(String(Math.max(0, current + delta)));
  };

  return (
    <div className="space-y-1.5">
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-3.5 text-xs font-semibold text-slate-500">
          Rp
        </span>
        <input
          type="text"
          inputMode="numeric"
          required={required}
          aria-label={ariaLabel}
          value={formatted}
          onChange={handleChange}
          placeholder={placeholder}
          className={`w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 ${className}`}
        />
      </div>

      {showQuickChips && (
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: '+50 rb', val: 50_000 },
            { label: '+100 rb', val: 100_000 },
            { label: '+500 rb', val: 500_000 },
            { label: '+1 jt', val: 1_000_000 },
          ].map((chip) => (
            <button
              key={chip.val}
              type="button"
              onClick={() => addIncrement(chip.val)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-[11px] font-mono font-medium text-slate-600 transition-colors"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
