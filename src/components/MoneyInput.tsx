import { type ChangeEvent } from 'react';
import { formatInteger, parseIntegerInput } from '../utils/format';

interface MoneyInputProps {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function MoneyInput({
  id,
  value,
  onChange,
  placeholder = '0',
  required = false,
  disabled = false,
  className = '',
  ariaLabel,
}: MoneyInputProps) {
  const displayValue = value > 0 ? formatInteger(value) : '';

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const parsed = parseIntegerInput(e.target.value);
    onChange(parsed);
  };

  return (
    <div className="relative flex items-center">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 font-mono text-sm font-medium text-[#A78BFA]"
      >
        $
      </span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        disabled={disabled}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={displayValue}
        onChange={handleChange}
        className={`min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] pl-8 pr-3.5 font-mono text-base font-medium text-white tabular-nums placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      />
    </div>
  );
}
