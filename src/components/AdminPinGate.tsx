import React, { useState } from 'react';
import { Delete, Lock, ShieldCheck } from 'lucide-react';

interface AdminPinGateProps {
  expectedPin: string;
  onUnlock: () => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Lightweight, zero-backdrop-filter numeric keypad shown ONLY on non-localhost `?view=admin`
 * sessions when an optional session PIN has been configured.
 */
export const AdminPinGate: React.FC<AdminPinGateProps> = ({ expectedPin, onUnlock }) => {
  const [entered, setEntered] = useState<string>('');
  const [error, setError] = useState<boolean>(false);

  const handleDigit = (d: string) => {
    if (entered.length >= expectedPin.length) return;
    const next = entered + d;
    setError(false);
    setEntered(next);

    if (next.length === expectedPin.length) {
      if (next === expectedPin) {
        onUnlock();
      } else {
        setError(true);
        window.setTimeout(() => {
          setEntered('');
        }, 380);
      }
    }
  };

  const handleBackspace = () => {
    setError(false);
    setEntered((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError(false);
    setEntered('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Validación de PIN de sesión remota"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#f5f5f5] dark:bg-[#0b0b0c] p-4 select-none"
    >
      <div className="w-full max-w-[320px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#121214] p-5 space-y-5">
        <div className="flex flex-col items-center text-center space-y-1.5">
          <div className="w-10 h-10 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-[#1a1a1e] flex items-center justify-center text-neutral-900 dark:text-neutral-100">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Control remoto protegido
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Ingresa el PIN de sesión para emitir comandos al presentador.
          </p>
        </div>

        {/* PIN dot slots */}
        <div className="flex items-center justify-center gap-2.5 py-1">
          {Array.from({ length: expectedPin.length }).map((_, idx) => {
            const filled = idx < entered.length;
            return (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border transition-colors ${
                  error
                    ? 'border-rose-500 bg-rose-500'
                    : filled
                      ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-900 dark:bg-neutral-100'
                      : 'border-neutral-300 dark:border-neutral-700 bg-transparent'
                }`}
              />
            );
          })}
        </div>

        {error && (
          <p className="text-center text-xs font-medium text-rose-600 dark:text-rose-400">
            PIN incorrecto. Intenta de nuevo.
          </p>
        )}

        {/* 3x4 Touch Numeric Keypad (>= 48px touch targets) */}
        <div className="grid grid-cols-3 gap-2">
          {DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-12 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-lg font-mono font-semibold text-neutral-900 dark:text-neutral-100 active:bg-neutral-200 dark:active:bg-neutral-800 cursor-pointer"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="h-12 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-xs font-medium text-neutral-600 dark:text-neutral-400 active:bg-neutral-200 dark:active:bg-neutral-800 cursor-pointer"
          >
            Limpiar
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-12 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] text-lg font-mono font-semibold text-neutral-900 dark:text-neutral-100 active:bg-neutral-200 dark:active:bg-neutral-800 cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Borrar último dígito"
            className="h-12 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#17171a] flex items-center justify-center text-neutral-700 dark:text-neutral-200 active:bg-neutral-200 dark:active:bg-neutral-800 cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-400 dark:text-neutral-500">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Sesión local sin bloqueo en localhost</span>
        </div>
      </div>
    </div>
  );
};
