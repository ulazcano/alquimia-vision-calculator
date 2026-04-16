import type { ReactNode } from "react";

/* ── Tooltip ──────────────────────────────────────────────────────── */

export function Tip({ text }: { text: string }) {
  return (
    <span className="tooltip-trigger" aria-label={text}>
      ?<span className="tooltip-content">{text}</span>
    </span>
  );
}

/* ── Label with Tooltip ───────────────────────────────────────────── */

export function Label({
  text,
  tip,
  children,
}: {
  text: string;
  tip?: string;
  children?: ReactNode;
}) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 text-sm font-medium mb-1" style={{ color: "var(--color-text-secondary)" }}>
        {text}
        {tip && <Tip text={tip} />}
      </span>
      {children}
    </label>
  );
}

/* ── Numeric Stepper ──────────────────────────────────────────────── */

export function NumField({
  value,
  onChange,
  min = 0,
  max = 999999,
  step = 1,
  decimals = 0,
  disabled = false,
  className = "",
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  decimals?: number;
  disabled?: boolean;
  className?: string;
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const round = (v: number) => Number(v.toFixed(decimals));

  return (
    <div className={`num-stepper ${className}`}>
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled || value <= min}
        onClick={() => onChange(round(clamp(value - step)))}
        aria-label="Decrease"
      >
        −
      </button>
      <input
        type="number"
        value={decimals > 0 ? value.toFixed(decimals) : value}
        disabled={disabled}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          if (!isNaN(v)) onChange(round(clamp(v)));
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled || value >= max}
        onClick={() => onChange(round(clamp(value + step)))}
        aria-label="Increase"
      >
        +
      </button>
    </div>
  );
}

/* ── Text Input ───────────────────────────────────────────────────── */

export function TextInput({
  value,
  onChange,
  placeholder,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full border rounded-md px-3 py-1.5 text-sm outline-none transition-colors focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-light)] ${className}`}
      style={{ borderColor: "var(--color-border)" }}
    />
  );
}

/* ── Select ───────────────────────────────────────────────────────── */

export function Select({
  value,
  onChange,
  options,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full border rounded-md px-3 py-1.5 text-sm outline-none bg-white transition-colors focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-light)] ${className}`}
      style={{ borderColor: "var(--color-border)" }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/* ── Section Header ───────────────────────────────────────────────── */

export function SectionHeader({ label }: { label: string }) {
  return <h2 className="section-title">{label}</h2>;
}

/* ── Info Card (blue) ─────────────────────────────────────────────── */

export function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="rounded-md px-3 py-2 text-xs"
      style={{
        background: "var(--color-primary-light)",
        border: "1px solid var(--color-primary-border)",
        color: "var(--color-primary)",
      }}
    >
      <div className="font-medium">{value}</div>
      <div style={{ opacity: 0.7 }}>{label}</div>
    </div>
  );
}

/* ── Status Badge ─────────────────────────────────────────────────── */

export function Badge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className="text-xs font-medium px-2 py-0.5 rounded-full"
      style={{
        background: ok ? "var(--color-success-light)" : "var(--color-danger-light)",
        color: ok ? "var(--color-success)" : "var(--color-danger)",
      }}
    >
      {label}
    </span>
  );
}

/* ── Alert ─────────────────────────────────────────────────────────── */

export function Alert({
  level,
  children,
}: {
  level: "success" | "warning" | "error";
  children: ReactNode;
}) {
  const colors = {
    success: {
      bg: "var(--color-success-light)",
      border: "var(--color-success-border)",
      text: "var(--color-success)",
    },
    warning: {
      bg: "var(--color-warning-light)",
      border: "var(--color-warning-border)",
      text: "var(--color-warning)",
    },
    error: {
      bg: "var(--color-danger-light)",
      border: "var(--color-danger-border)",
      text: "var(--color-danger)",
    },
  }[level];

  return (
    <div
      className="rounded-md px-4 py-3 text-sm"
      style={{ background: colors.bg, border: `1px solid ${colors.border}`, color: colors.text }}
    >
      {children}
    </div>
  );
}

/* ── Formatting helpers ───────────────────────────────────────────── */

export function fmt(n: number): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

export function fmtUsd(n: number): string {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtGb(mb: number): string {
  return (mb / 1024).toFixed(1);
}
