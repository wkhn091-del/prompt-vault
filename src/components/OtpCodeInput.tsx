"use client";

import { useRef, type KeyboardEvent, type ClipboardEvent } from "react";

const LENGTH = 8;

type Props = {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
};

/** Standard 8-box OTP input — familiar pattern used on most auth sites. */
export function OtpCodeInput({ value, onChange, disabled }: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] ?? "");

  function setAt(index: number, char: string) {
    const next = digits.slice();
    next[index] = char;
    onChange(next.join("").replace(/\D/g, "").slice(0, LENGTH));
  }

  function onDigit(index: number, raw: string) {
    const digit = raw.replace(/\D/g, "").slice(-1);
    if (!digit) {
      setAt(index, "");
      return;
    }
    setAt(index, digit);
    refs.current[index + 1]?.focus();
  }

  function onKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (digits[index]) {
        setAt(index, "");
      } else if (index > 0) {
        setAt(index - 1, "");
        refs.current[index - 1]?.focus();
      }
      return;
    }
    if (e.key === "ArrowLeft" && index > 0) {
      refs.current[index - 1]?.focus();
    }
    if (e.key === "ArrowRight" && index < LENGTH - 1) {
      refs.current[index + 1]?.focus();
    }
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, LENGTH);
    if (!pasted) return;
    onChange(pasted);
    const focusAt = Math.min(pasted.length, LENGTH - 1);
    refs.current[focusAt]?.focus();
  }

  return (
    <div
      className="flex justify-between gap-1.5 sm:gap-2"
      dir="ltr"
      role="group"
      aria-label="One-time verification code"
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${index + 1} of ${LENGTH}`}
          disabled={disabled}
          value={digit}
          maxLength={1}
          onChange={(e) => onDigit(index, e.target.value)}
          onKeyDown={(e) => onKeyDown(index, e)}
          onPaste={onPaste}
          onFocus={(e) => e.currentTarget.select()}
          className="h-12 min-w-0 flex-1 rounded-xl border border-[#d4af7a]/22 bg-[#12100e] text-center font-[family-name:var(--font-mono)] text-[18px] font-semibold text-[#f0d9a8] outline-none transition focus:border-[#d4af7a]/65 focus:bg-[#161310] focus:ring-2 focus:ring-[#d4af7a]/25 disabled:opacity-50 sm:h-14 sm:text-[20px]"
        />
      ))}
    </div>
  );
}
